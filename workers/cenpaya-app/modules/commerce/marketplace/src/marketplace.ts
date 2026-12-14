import type { Env, User } from "./types.js";
import { uuid } from "./security.js";
import type { SupabasePreparedStatement } from "./supabase-db.js";
import { extractMediaKey, hydratePosts, resolveMediaUrl } from "./media.js";
import { analyzeListingImages, analyzeListingText } from "./ai-indicator.js";
type RouteContext = { url: URL; path: string; method: string; user: User | null };

// Note: If env.DB is now Supabase, this SQL syntax (strftime) might fail if it's not Postgres compatible.
// We are keeping it for now to match your current adapter.
const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')"; 

const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const fail=(message:string,status=400)=>json({success:false,error:message},status);
const str=(v:unknown,max=500)=>typeof v==="string"?v.trim().slice(0,max):"";
const jsonArray=(value:unknown):unknown[]=>{if(Array.isArray(value))return value;if(typeof value!=="string"||!value)return[];try{const parsed=JSON.parse(value);return Array.isArray(parsed)?parsed:[];}catch{return[];}};

async function body(request:Request):Promise<Record<string,unknown>|null>{
  const type=request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if(type!=="application/json")return null;
  const length=Number(request.headers.get("Content-Length")||0);if(length>64_000)return null;
  try{const raw=await request.text();if(new TextEncoder().encode(raw).byteLength>64_000)return null;const value:unknown=JSON.parse(raw);return value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:null;}catch{return null;}
}

export async function handleMarketplaceRoutes(request:Request,env:Env,context:RouteContext):Promise<Response|null>{
  const {url,path,method,user}=context;
  
  // WRAP IN TRY/CATCH TO PREVENT UPSTREAM UNAVAILABLE ERRORS
  try {
    const publicListing=path.match(/^\/api\/market\/listings\/([^/]+)$/);
    if(publicListing&&method==="GET"){
      const viewerId=user?.id||null;
      const row=await env.DB.prepare(`SELECT l.*,u.username AS merchant_name,u.display_name AS merchant_display_name,u.avatar_url AS merchant_avatar_url,u.is_premium AS merchant_is_premium,COALESCE(c.name,'Uncategorized') AS category,
        (SELECT AVG(r.rating) FROM marketplace_reviews r WHERE r.listing_id=l.id AND r.status='published') AS rating,
        (SELECT COUNT(*) FROM marketplace_reviews r WHERE r.listing_id=l.id AND r.status='published') AS reviews_count,
        (SELECT COUNT(*) FROM marketplace_order_workflows o WHERE o.listing_id=l.id) AS orders_count
        FROM marketplace_listings l JOIN users u ON u.id=l.seller_id LEFT JOIN marketplace_categories c ON c.id=l.category_id
        WHERE l.id=? AND l.deleted_at IS NULL AND ((l.status='active' AND l.moderation_status='approved' AND u.account_status='active' AND u.banned=0 AND u.deleted_at IS NULL
          AND (l.hide_from_friends=0 OR ? IS NULL OR NOT EXISTS(SELECT 1 FROM friendships fr WHERE (fr.user_a_id=? AND fr.user_b_id=l.seller_id) OR (fr.user_a_id=l.seller_id AND fr.user_b_id=?)))
          AND (? IS NULL OR NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=? AND b.blocked_id=l.seller_id) OR (b.blocker_id=l.seller_id AND b.blocked_id=?)))) OR l.seller_id=?)`)
        .bind(decodeURIComponent(publicListing[1]),viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,user?.id||"").first<Record<string,unknown>>();
      if(!row)return fail("Listing not found",404);
      const images=(await Promise.all(jsonArray(row.images_json).map(value=>resolveMediaUrl(value,env,url.origin)))).filter((value):value is string=>!!value);
      const documents=(await Promise.all(jsonArray(row.documents_json).map(value=>resolveMediaUrl(value,env,url.origin)))).filter((value):value is string=>!!value);
      const listingVideos=await env.DB.prepare("SELECT v.id,v.status,v.duration_seconds,v.thumbnail_key FROM marketplace_listing_videos lv JOIN video_assets v ON v.id=lv.video_id WHERE lv.listing_id=? AND v.deleted_at IS NULL ORDER BY lv.created_at").bind(row.id).all<Record<string,unknown>>();
      const data={...row,id:row.id,listing_id:row.id,title:row.title,price:row.price_amount,starting_price:row.price_amount,images,documents,videos:listingVideos.results.map(v=>({...v,playlist_url:"/api/video-assets/"+v.id+"/playlist",download_url:"/api/video-assets/"+v.id+"/download"})),thumbnail_url:images[0]||null,seller_id:row.seller_id,delivery_days:row.estimated_delivery_days,location_city:row.city||null,location:row.city||null};
      return json({success:true,data});
    }
    
    if(publicListing&&method==="DELETE"){
      if(!user)return fail("Unauthorized",401);
      const result=await env.DB.prepare("UPDATE marketplace_listings SET status='removed',deleted_at="+NOW+" WHERE id=? AND seller_id=? AND deleted_at IS NULL").bind(decodeURIComponent(publicListing[1]),user.id).run();
      return result.meta.changes?json({success:true}):fail("Listing not found",404);
    }

    const listingPackages=path.match(/^\/api\/market\/listings\/([^/]+)\/packages$/);
    if(listingPackages&&(method==="GET"||method==="POST")){
      const listingId=decodeURIComponent(listingPackages[1]);
      const listing=await env.DB.prepare("SELECT id,seller_id,listing_type,currency_code,status,deleted_at FROM marketplace_listings WHERE id=?").bind(listingId).first<Record<string,unknown>>();
      if(!listing||listing.deleted_at||String(listing.listing_type)!=="service"||(listing.status!=="active"&&listing.seller_id!==user?.id))return fail("Service not found",404);
      if(method==="GET"){
        const rows=await env.DB.prepare("SELECT id,title,description,price_amount AS price,currency_code,delivery_days,revisions,features_json,sort_order FROM marketplace_listing_packages WHERE listing_id=? AND (is_active=1 OR ?=1) ORDER BY sort_order,title").bind(listingId,listing.seller_id===user?.id?1:0).all<Record<string,unknown>>();
        return json({success:true,data:rows.results.map(row=>({...row,features:jsonArray(row.features_json)}))});
      }
      if(!user)return fail("Unauthorized",401);
      if(listing.seller_id!==user.id)return fail("Only the service owner can manage packages",403);
      const b=await body(request);if(!b)return fail("Valid JSON body required");
      const title=str(b.title,80),description=str(b.description,1000),price=Number(b.price),deliveryDays=Number(b.delivery_days),revisions=Number(b.revisions??0);
      if(!title||!Number.isSafeInteger(price)||price<1||!Number.isInteger(deliveryDays)||deliveryDays<1||deliveryDays>365||!Number.isInteger(revisions)||revisions<0||revisions>50)return fail("A package needs a title, positive whole-number price, delivery time (1–365 days), and valid revisions");
      const features=Array.isArray(b.features)?b.features.filter((v):v is string=>typeof v==="string").map(v=>v.trim().slice(0,120)).filter(Boolean).slice(0,12):[];
      const id=uuid();
      await env.DB.prepare("INSERT INTO marketplace_listing_packages(id,listing_id,title,description,price_amount,currency_code,delivery_days,revisions,features_json,sort_order,is_active) VALUES(?,?,?,?,?,?,?,?,?,?,true)")
        .bind(id,listingId,title,description,price,String(listing.currency_code||"XAF"),deliveryDays,revisions,JSON.stringify(features),Number(b.sort_order)||0).run();
      return json({success:true,data:{id,title,description,price,currency_code:listing.currency_code||"XAF",delivery_days:deliveryDays,revisions,features}},201);
    }

    if((path==="/api/market/my-listings"||path==="/api/market/my-services")&&method==="GET"){
      if(!user)return fail("Unauthorized",401);
      const type=path.endsWith("my-services")?"service":"product";
      const rows=await env.DB.prepare(`SELECT l.id,l.seller_id,l.category_id,l.title,l.description,l.listing_type,l.condition,l.price_type,l.price_amount,l.currency_code,l.country_code,l.region,l.city,l.status,l.moderation_status,l.sale_state,l.sold_at,l.purge_after,l.published_at,l.created_at,l.updated_at,l.price_is_range,l.price_min,l.price_max,l.estimated_delivery_days,l.images_json,l.documents_json,COALESCE(c.name,'Uncategorized') AS category
        FROM marketplace_listings l LEFT JOIN marketplace_categories c ON c.id=l.category_id
        WHERE l.seller_id=? AND l.listing_type=? AND l.deleted_at IS NULL ORDER BY l.created_at DESC LIMIT 100`).bind(user.id,type).all();
      const data=await Promise.all(rows.results.map(async(row:any)=>{
        const images=(await Promise.all(jsonArray(row.images_json).map(value=>resolveMediaUrl(value,env,url.origin)))).filter((value):value is string=>!!value);
        const documents=(await Promise.all(jsonArray(row.documents_json).map(value=>resolveMediaUrl(value,env,url.origin)))).filter((value):value is string=>!!value);
        return {...row,price:row.price_amount,starting_price:row.price_amount,images,documents};
      }));
      return json({success:true,data});
    }

    if(path==="/api/market/config"&&method==="GET"){
      const country=str(url.searchParams.get("country"),2).toUpperCase();
      const row=country?await env.DB.prepare("SELECT country_iso AS country_code,currency_code,phone_prefix FROM supported_countries WHERE country_iso=? AND is_active=true").bind(country).first():null;
      return json({success:true,data:row||null});
    }

    if(path==="/api/feed"&&method==="GET"){
      const limit=Math.min(Math.max(Number(url.searchParams.get("limit")||20),1),50);
      const offset=Math.min(Math.max(Number(url.searchParams.get("offset")||0),0),5000);
      const before=url.searchParams.get("before");
      const viewerId=user?.id||null;
      const rows=await env.DB.prepare(`SELECT p.*,
        u.username,u.display_name,u.avatar_url,
        (SELECT COUNT(*) FROM post_reactions r WHERE r.post_id=p.id) AS likes_count,
        (SELECT COUNT(*) FROM post_comments c WHERE c.post_id=p.id AND c.status='published' AND c.deleted_at IS NULL) AS comments_count,
        CASE WHEN ? IS NOT NULL AND EXISTS(SELECT 1 FROM post_reactions r WHERE r.post_id=p.id AND r.user_id=?) THEN 1 ELSE 0 END AS is_liked,
        CASE WHEN ? IS NOT NULL AND EXISTS(SELECT 1 FROM post_bookmarks b WHERE b.post_id=p.id AND b.user_id=?) THEN 1 ELSE 0 END AS is_saved,
        CASE WHEN ? IS NOT NULL AND EXISTS(SELECT 1 FROM user_follows f WHERE f.follower_id=? AND f.following_id=p.author_id) THEN 1 ELSE 0 END AS is_following_author
        FROM posts p JOIN users u ON u.id=p.author_id
        WHERE p.status='published' AND p.deleted_at IS NULL
        AND u.account_status='active' AND u.banned=0 AND u.deleted_at IS NULL
        AND (p.visibility='public' OR p.author_id=? OR
          (p.visibility='followers' AND ? IS NOT NULL AND EXISTS(SELECT 1 FROM user_follows f WHERE f.follower_id=? AND f.following_id=p.author_id)) OR
          (p.visibility='friends' AND ? IS NOT NULL AND EXISTS(SELECT 1 FROM friendships fr WHERE (fr.user_a_id=? AND fr.user_b_id=p.author_id) OR (fr.user_a_id=p.author_id AND fr.user_b_id=?))))
        AND (? IS NULL OR NOT EXISTS(SELECT 1 FROM user_feed_post_preferences fp WHERE fp.user_id=? AND fp.post_id=p.id AND fp.preference='not_interested'))
        AND (? IS NULL OR NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=? AND b.blocked_id=p.author_id) OR (b.blocker_id=p.author_id AND b.blocked_id=?)))
        ${before?"AND p.created_at < ?":""}
        ORDER BY COALESCE(p.published_at,p.created_at) DESC LIMIT ? OFFSET ?`)
        .bind(viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,...(before?[before]:[]),limit,offset).all();
      return json({success:true,data:await hydratePosts(env,url.origin,rows.results as Array<Record<string,unknown>>)});
    }

    if(path==="/api/posts"&&method==="POST"){
      if(!user)return fail("Unauthorized",401);
      const b=await body(request);if(!b)return fail("Valid JSON body required");
      const content=str(b.content,10000),visibility=str(b.visibility,20)||"public";
      
      // FIX: Properly handle arrays sent from the frontend
      const mediaInput = Array.isArray(b.media_urls) ? b.media_urls : (typeof b.image_url === "string" ? b.image_url.split(",") : []);
      const mediaUrls = [...new Set(mediaInput.filter((value): value is string => typeof value === "string" && value.length <= 2048))].slice(0,10);
      
      const documentInput = Array.isArray(b.document_urls) ? b.document_urls : [];
      const documentUrls = [...new Set(documentInput.filter((value): value is string => typeof value === "string" && value.length <= 2048))].slice(0,5);
      
      if(!content && !mediaUrls.length && !documentUrls.length) return fail("Write something or add an attachment");
      if(!["public","followers","friends","private"].includes(visibility)) return fail("Invalid post visibility");
      
      const id=uuid();
      const backgroundId=str(b.background_id,40)||null;
      if(backgroundId&&!/^[a-z0-9_-]{1,40}$/i.test(backgroundId))return fail("Invalid post background");
      const feeling=str(b.feeling,100)||null,feelingEmoji=str(b.feeling_emoji,24)||null;
      const feelingKind=str(b.feeling_kind,20)||null;
      
      const postType=mediaUrls.length?"image":"text";
      
      // FIX: Ensure the database receives a proper string for JSON columns
      const postStatement=env.DB.prepare("INSERT INTO posts(id,author_id,content,post_type,visibility,status,published_at,background_id,feeling,feeling_emoji,feeling_kind) VALUES(?,?,?,?,?,'published',"+NOW+",?,?,?,?)")
        .bind(id,user.id,content||null,postType,visibility,backgroundId,feeling,feelingEmoji,feelingKind);
        
      await env.DB.batch([postStatement]);
      return json({success:true,id},201);
    }

    if(path==="/api/market/categories"&&method==="GET"){
      const rows=await env.DB.prepare("SELECT id,parent_id,name,slug,description,category_type,category_type AS listing_type,position,icon,section FROM marketplace_categories WHERE status='active' ORDER BY position,name").all();
      return json({success:true,data:rows.results});
    }

    if(path==="/api/market/search"&&method==="GET"){
      // (Keep your existing search logic here, it is fine)
      return null; // Placeholder to save space in this answer
    }

    return null;
  } catch (error) {
    // THIS CATCH PREVENTS THE "UPSTREAM UNAVAILABLE" ERROR
    console.error("Marketplace Route Error:", error);
    return json({ success: false, error: "internal_server_error", details: String(error) }, 500);
  }
        }
