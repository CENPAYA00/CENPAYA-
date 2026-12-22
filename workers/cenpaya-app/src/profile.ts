import type { Env, User } from "../../shared/src/types.js";
import { hydrateUserMedia } from "../modules/storage/src/media.js";
type RouteContext = { url: URL; path: string; method: string; user: User | null };
const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const fail=(message:string,status=400)=>json({success:false,error:message},status);
const str=(v:unknown,max=500)=>typeof v==="string"?v.trim().slice(0,max):"";
async function body(request:Request):Promise<Record<string,unknown>|null>{
  const type=request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if(type!=="application/json")return null;
  const length=Number(request.headers.get("Content-Length")||0);if(length>64_000)return null;
  try{const raw=await request.text();if(new TextEncoder().encode(raw).byteLength>64_000)return null;const value:unknown=JSON.parse(raw);return value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:null;}catch{return null;}
}

async function loadOwnProfile(env:Env,url:URL,userId:string):Promise<Record<string,unknown>|null>{
  const row=await env.DB.prepare(`SELECT id,username,display_name,email,phone,email_verified,is_phone_verified AS phone_verified,
    is_premium,is_premium AS is_subscribed,role,onboarding_completed,avatar_url,cover_url,bio,country_iso,
    location_city,location_region,location_country,occupation,gender,date_of_birth,profile_visibility,
    created_at,followers_count,sales_count,reputation_score
    FROM users WHERE id=? AND deleted_at IS NULL`).bind(userId).first<Record<string,unknown>>();
  if(!row)return null;
  const [profile]=await hydrateUserMedia(env,url.origin,[row]);
  return profile||null;
}

export async function handleProfileRoutes(request:Request,env:Env,context:RouteContext):Promise<Response|null>{
  const {url,path,method,user}=context;
  if(path==="/api/me"&&method==="GET"){
    if(!user)return fail("Unauthorized",401);
    const profile=await loadOwnProfile(env,url,user.id);
    if(!profile)return fail("Profile not found",404);
    const trust=await env.DB.prepare(`SELECT COUNT(*) AS reviews_count,ROUND(AVG(r.rating),2) AS average_rating
      FROM marketplace_reviews r JOIN marketplace_listings l ON l.id=r.listing_id
      WHERE l.seller_id=? AND r.status='published'`).bind(user.id).first<{reviews_count:number;average_rating:number|null}>();
    return json({success:true,user:{...profile,reviews_count:Number(trust?.reviews_count||0),average_rating:Number(trust?.average_rating||0)}});
  }
  if(path==="/api/me/profile"&&method==="PATCH"){
    if(!user)return fail("Unauthorized",401);
    const b=await body(request);if(!b)return fail("Valid JSON body required");
    const fieldMap: Record<string,string> = {
      username:"username", display_name:"display_name", bio:"bio", avatar_url:"avatar_url", phone:"phone",
      country_iso:"country_iso", country_code:"country_iso",
      preferred_lang:"preferred_lang", preferred_language:"preferred_lang",
      location_city:"location_city", location_region:"location_region",
      location_country:"location_country", occupation:"occupation",
      profile_visibility:"profile_visibility", gender:"gender",
      date_of_birth:"date_of_birth", onboarding_completed:"onboarding_completed"
    };
    const fields=Object.keys(fieldMap).filter(k=>Object.prototype.hasOwnProperty.call(b,k));
    if(!fields.length)return fail("No supported profile fields supplied");
    const values:unknown[]=[];
    const sets=fields.map(k=>{
      const column=fieldMap[k];
      let value=b[k];
      if(k==="onboarding_completed"){
        if(typeof value!=="boolean")return "";
      }else{
        if(typeof value!=="string"&&value!==null)return "";
        value=typeof value==="string"?value.trim().slice(0,k==="bio"?2000:k==="display_name"?100:255):null;
      }
      if(k==="avatar_url"&&value!==null){
        const avatarPrefix=`https://vtfwglrjjznxxujrlcnb.supabase.co/storage/v1/object/public/avatars/${user.id}/`;
        if(typeof value!=="string"||!value.startsWith(avatarPrefix)||value.slice(avatarPrefix.length).includes("/"))return "";
      }
      if(k==="username"&&value!==null){
        const username=str(value,30).toLowerCase();
        if(!/^[a-z0-9_]{3,30}$/.test(username))return "";
        value=username;
      }
      if(k==="country_iso"||k==="country_code"){
        if(value!==null&&!/^[A-Za-z]{2}$/.test(String(value)))return "";
        if(value!==null)value=String(value).toUpperCase();
      }
      if(k==="profile_visibility"&&value!==null&&![ "public","private","followers" ].includes(String(value)))return "";
      values.push(value);
      return '"'+column+'"=?';
    });
    if(sets.some(x=>!x))return fail("Invalid profile field value");
    if(b.username!==undefined){
      const username=str(b.username,30).toLowerCase();
      const taken=await env.DB.prepare("SELECT 1 FROM users WHERE lower(username)=? AND id<>?").bind(username,user.id).first();
      if(taken)return fail("Username is already taken",409);
    }
    values.push(user.id);
    await env.DB.prepare("UPDATE users SET "+sets.join(",")+",updated_at="+NOW+" WHERE id=?").bind(...values).run();
    const profile=await loadOwnProfile(env,url,user.id);
    return json({success:true,user:profile});
  }
  if(path==="/api/profiles/search"&&method==="GET"){
    if(!user)return fail("Unauthorized",401);
    const q=str(url.searchParams.get("q"),60).replace(/[%_]/g,"").trim();
    if(q.length<2)return json({success:true,data:[]});
    const limit=Math.min(Math.max(Number(url.searchParams.get("limit")||20),1),30);
    const rows=await env.DB.prepare("SELECT id,username,display_name,avatar_url FROM users WHERE account_status='active' AND banned=0 AND deleted_at IS NULL AND (lower(username) LIKE lower(?) OR lower(display_name) LIKE lower(?)) ORDER BY followers_count DESC,created_at DESC LIMIT ?")
      .bind("%"+q+"%","%"+q+"%",limit).all();
    return json({success:true,data:await hydrateUserMedia(env,url.origin,rows.results as Array<Record<string,unknown>>)});
  }
  const publicProfile=path.match(/^\/api\/profiles\/([^/]+)$/);
  if(publicProfile&&publicProfile[1]!=="suggestions"&&method==="GET"){
    const key=decodeURIComponent(publicProfile[1]);
    const profile=await env.DB.prepare("SELECT id,username,display_name,avatar_url,cover_url,bio,phone,email,phone_verified,country_code,location_city,location_region,occupation,is_premium,followers_count,sales_count,reputation_score,created_at,profile_visibility FROM users WHERE (id=? OR lower(username)=lower(?)) AND account_status='active' AND banned=0 AND deleted_at IS NULL").bind(key,key).first<Record<string,unknown>>();
    if(!profile)return fail("Profile not found",404);
    const ownerId=String(profile.id),viewerId=user?.id||null;
    let isFollower=false;
    if(viewerId!==ownerId){
      const blocked=await env.DB.prepare("SELECT 1 FROM user_blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?)").bind(ownerId,viewerId||"",viewerId||"",ownerId).first();
      if(blocked)return fail("Profile not found",404);
      const follows=viewerId?await env.DB.prepare("SELECT 1 FROM user_follows WHERE follower_id=? AND following_id=?").bind(viewerId,ownerId).first():null;
      isFollower=!!follows;
      if(profile.profile_visibility==="private"||(profile.profile_visibility==="followers"&&!isFollower))return fail("Profile not found",404);
    }
    const visibility=await env.DB.prepare("SELECT bio,phone,email,joined,occupation,location FROM user_profile_details_visibility WHERE user_id=?").bind(ownerId).first<Record<string,string>>();
    const defaults={bio:"public",phone:"followers",email:"private",joined:"public",occupation:"public",location:"followers"};
    const rules={...defaults,...(visibility||{})};
    const canSee=(rule:string)=>viewerId===ownerId||rule==="public"||(rule==="followers"&&isFollower);
    const trust=await env.DB.prepare(`SELECT COUNT(*) AS reviews_count,ROUND(AVG(r.rating),2) AS average_rating
      FROM marketplace_reviews r JOIN marketplace_listings l ON l.id=r.listing_id
      WHERE l.seller_id=? AND r.status='published'`).bind(ownerId).first<{reviews_count:number;average_rating:number|null}>();
    const data={...profile,
      is_subscribed:!!profile.is_premium,
      is_phone_verified:!!profile.phone_verified,
      reviews_count:Number(trust?.reviews_count||0),
      average_rating:Number(trust?.average_rating||0),
      bio:canSee(rules.bio)?profile.bio:null,
      phone:canSee(rules.phone)?profile.phone:null,
      email:canSee(rules.email)?profile.email:null,
      occupation:canSee(rules.occupation)?profile.occupation:null,
      country_code:canSee(rules.location)?profile.country_code:null,
      location_city:canSee(rules.location)?profile.location_city:null,
      location_region:canSee(rules.location)?profile.location_region:null,
      created_at:canSee(rules.joined)?profile.created_at:null
    };
    delete (data as Record<string,unknown>).profile_visibility;
    const [hydrated]=await hydrateUserMedia(env,url.origin,[data as Record<string,unknown>]);
    return json({success:true,data:hydrated});
  }
  if(path==="/api/profiles/suggestions"&&method==="GET"){
    const rows=await env.DB.prepare("SELECT id,username,avatar_url FROM public_profiles ORDER BY created_at DESC LIMIT 12").all();
    return json({success:true,data:await hydrateUserMedia(env,url.origin,rows.results as Array<Record<string,unknown>>)});
  }
  if(path==="/api/countries"&&method==="GET"){
    try{
      const rows=await env.DB.prepare("SELECT country_iso,country_iso AS country_code,name,currency_code,phone_prefix,is_active,currency_value_in_xaf,flag_emoji,regions AS regions_json,enabled_methods AS enabled_methods_json FROM supported_countries WHERE is_active=true ORDER BY name").all<Record<string,unknown>>();
      const parseArray=(value:unknown):unknown[]=>{
        if(Array.isArray(value))return value;
        if(typeof value!=="string"||!value)return [];
        try{const parsed=JSON.parse(value);return Array.isArray(parsed)?parsed:[];}catch{return [];}
      };
      const data=rows.results.map(row=>({
        ...row,
        flag_emoji:row.flag_emoji||null,
        currency_value_in_xaf:Number(row.currency_value_in_xaf||1),
        regions:parseArray(row.regions_json),
        enabled_methods:parseArray(row.enabled_methods_json),
        is_active:Boolean(row.is_active),
      }));
      return json({success:true,data});
    }catch{
      return fail("Country configuration is unavailable. Check the Supabase country configuration schema.",503);
    }
  }

  return null;
}
