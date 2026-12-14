import type { Env } from "./types.js";
import { digest, cacheGet, cachePut } from "./security.js";
import { hydratePosts, resolveMediaUrl } from "./media.js";

type SearchHit = {
  id: string; kind: string; title: string; subtitle: string; cover: string | null;
  meta: string; is_demo: boolean; score: unknown; snippet: string;
};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{
  status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"},
});
const fail=(message:string,status=400)=>json({success:false,error:message},status);
const asRecord=(value:unknown):Record<string,unknown> =>
  value!==null&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
const firstString=(...values:unknown[]):string=>{
  const value=values.find(item=>typeof item==="string"&&item.length>0);
  return typeof value==="string"?value:"";
};
const str=(value:unknown,max=200)=>typeof value==="string"?value.trim().slice(0,max):"";
const SEARCH_STOP_WORDS = new Set(["the","and","for","with","from","your","you","are","that","this","how","what","who","where","when","les","des","une","pour","avec","dans","sur","qui","que","est","sont"]);
function searchTopics(value:string):string[]{
 return [...new Set(value.toLowerCase().normalize("NFKD").replace(/[^\\p{L}\\p{N}]+/gu," ").split(/\\s+/)
  .filter(token=>token.length>=2&&token.length<=28&&!SEARCH_STOP_WORDS.has(token)))].slice(0,8);
}
function relevanceSql(columns:string[],terms:string[],weight:number):{sql:string;binds:string[]}{
 const expression=columns.join(" || ' ' || ");
 const clauses=terms.map(() => `(CASE WHEN instr(lower(${expression}),?)>0 THEN ${weight} ELSE 0 END)`);
 return {sql:clauses.length?`(${clauses.join("+")})`:"0",binds:terms};
}

async function fallbackSearch(env:Env,url:URL,q:string,kind:string,limit:number,viewerId:string|null):Promise<SearchHit[]>{
  if(kind==="all"){
    const [posts,listings,services]=await Promise.all([
      fallbackSearch(env,url,q,"home",limit,viewerId),
      fallbackSearch(env,url,q,"market",limit,viewerId),
      fallbackSearch(env,url,q,"services",limit,viewerId),
    ]);
    return [...posts,...listings,...services].slice(0,limit);
  }
  const term="%"+q.toLowerCase().replace(/[%_]/g,"")+"%",results:SearchHit[]=[];
  if(kind==="home"){
    const terms=searchTopics(q),postScore=relevanceSql(["COALESCE(p.content,'')","COALESCE(u.username,'')","COALESCE(u.display_name,'')"],terms,3);
    const tokenMatch=terms.length?` OR ${terms.map(()=>"(instr(lower(COALESCE(p.content,'')||' '||COALESCE(u.username,'')||' '||COALESCE(u.display_name,'')),?)>0)").join(" OR ")}`:"";
    const rows=await env.DB.prepare(`SELECT p.*,u.username,u.display_name,u.avatar_url,u.is_demo,
      (CASE WHEN lower(COALESCE(p.content,'')) LIKE ? THEN 12 ELSE 0 END+
       CASE WHEN lower(COALESCE(u.username,'')) LIKE ? THEN 8 ELSE 0 END+
       CASE WHEN lower(COALESCE(u.display_name,'')) LIKE ? THEN 6 ELSE 0 END+
       ${postScore.sql}) AS relevance_score
      FROM posts p JOIN users u ON u.id=p.author_id
      WHERE p.status='published' AND p.deleted_at IS NULL AND p.visibility='public'
      AND u.account_status='active' AND u.banned=0 AND u.deleted_at IS NULL
      AND (? IS NULL OR NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=? AND b.blocked_id=p.author_id) OR (b.blocker_id=p.author_id AND b.blocked_id=?)))
      AND (lower(COALESCE(p.content,'')) LIKE ? OR lower(COALESCE(u.username,'')) LIKE ? OR lower(COALESCE(u.display_name,'')) LIKE ?${tokenMatch})
      ORDER BY relevance_score DESC,COALESCE(p.published_at,p.created_at) DESC LIMIT ?`)
      .bind(term,term,term,...postScore.binds,viewerId,viewerId,viewerId,term,term,term,...terms,limit).all<Record<string,unknown>>();
    const posts=await hydratePosts(env,url.origin,rows.results);
    for(const post of posts){
      const content=firstString(post.content,"Post");
      const image=firstString(typeof post.image_url==="string"?post.image_url.split(",")[0]:"");
      results.push({id:String(post.id),kind:"post",title:content.slice(0,100),subtitle:firstString(post.username?"@"+String(post.username):"",post.display_name),cover:image||null,meta:post.created_at?new Date(String(post.created_at)).toLocaleDateString():"",is_demo:post.is_demo===true||post.is_demo===1,score:null,snippet:content.slice(0,320)});
    }
  }else{
    const listingType=kind==="services"?"service":"product";
    const terms=searchTopics(q),listingScore=relevanceSql(["COALESCE(l.title,'')","COALESCE(l.description,'')","COALESCE(u.username,'')"],terms,2);
    const tokenMatch=terms.length?` OR ${terms.map(()=>"(instr(lower(COALESCE(l.title,'')||' '||COALESCE(l.description,'')||' '||COALESCE(u.username,'')),?)>0)").join(" OR ")}`:"";
    const rows=await env.DB.prepare(`SELECT l.id AS listing_id,l.title AS product_title,l.description,l.price_amount,l.currency_code,l.listing_type,l.images_json,l.city,l.country_code,
      COALESCE(l.published_at,l.created_at) AS published_date,u.username AS merchant_name,l.is_demo AS is_demo,
      CASE WHEN EXISTS(SELECT 1 FROM user_follows f WHERE f.follower_id=? AND f.following_id=l.seller_id) THEN 18 ELSE 0 END AS relationship_score,
      COALESCE((SELECT SUM(i.score) FROM user_interest_signals i WHERE i.user_id=? AND i.score>0 AND instr(lower(l.title||' '||COALESCE(l.description,'')),i.topic_key)>0),0) AS interest_score,
      (CASE WHEN lower(COALESCE(l.title,'')) LIKE ? THEN 18 ELSE 0 END+
       CASE WHEN lower(COALESCE(l.description,'')) LIKE ? THEN 9 ELSE 0 END+
       CASE WHEN lower(COALESCE(u.username,'')) LIKE ? THEN 6 ELSE 0 END+
       ${listingScore.sql}) AS relevance_score
      FROM marketplace_listings l JOIN users u ON u.id=l.seller_id
      WHERE l.status='active' AND l.deleted_at IS NULL AND l.moderation_status='approved'
      AND u.account_status='active' AND u.banned=0 AND u.deleted_at IS NULL AND l.listing_type=?
      AND (l.hide_from_friends=0 OR ? IS NULL OR NOT EXISTS(SELECT 1 FROM friendships fr WHERE (fr.user_a_id=? AND fr.user_b_id=l.seller_id) OR (fr.user_a_id=l.seller_id AND fr.user_b_id=?)))
      AND (? IS NULL OR NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=? AND b.blocked_id=l.seller_id) OR (b.blocker_id=l.seller_id AND b.blocked_id=?)))
      AND (lower(COALESCE(l.title,'')) LIKE ? OR lower(COALESCE(l.description,'')) LIKE ? OR lower(COALESCE(u.username,'')) LIKE ?${tokenMatch})
      ORDER BY relevance_score DESC,(l.boosted_until IS NOT NULL AND l.boosted_until > strftime('%Y-%m-%dT%H:%M:%fZ','now')) DESC,(relationship_score+interest_score) DESC,COALESCE(l.published_at,l.created_at) DESC LIMIT ?`)
      .bind(viewerId,viewerId,term,term,term,...listingScore.binds,listingType,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,term,term,term,...terms,limit).all<Record<string,unknown>>();
    for(const row of rows.results){
      let keys:string[]=[];
      if(typeof row.images_json==="string"){try{const parsed:unknown=JSON.parse(row.images_json);if(Array.isArray(parsed))keys=parsed.filter((value):value is string=>typeof value==="string");}catch{}}
      const images=await Promise.all(keys.map(value=>resolveMediaUrl(value,env,url.origin)));
      const cover=images.find((value):value is string=>!!value)||null;
      const price=row.price_amount??null,currency=firstString(row.currency_code,"XAF");
      results.push({id:String(row.listing_id),kind:listingType==="service"?"service":"listing",
        title:firstString(row.product_title,"Marketplace item"),subtitle:firstString(row.merchant_name?"@"+String(row.merchant_name):"",row.city,row.country_code),
        cover,meta:price===null?"":Number(price).toLocaleString()+" "+currency,is_demo:row.is_demo===true||row.is_demo===1,
        score:null,snippet:firstString(row.description).slice(0,320)});
    }
  }
  return results;
}

export async function handleSearchRoute(request:Request,env:Env,viewerId:string|null=null):Promise<Response|null>{
  const url=new URL(request.url);
  if(url.pathname.replace(/\/$/,"")!=="/api/search"||request.method.toUpperCase()!=="GET")return null;
  const q=str(url.searchParams.get("q"),200),requestedKind=str(url.searchParams.get("type"),20)||"all";
  const kind=["all","home","market","services"].includes(requestedKind)?requestedKind:"all";
  const limit=Math.min(Math.max(Number(url.searchParams.get("limit")||30),1),50);
  if(!q)return json({success:true,data:[]});
  if(viewerId){
    // Debounced searches can fire repeatedly while a user types. Count a topic
    // at most once per six hours so typing does not overwhelm real interests.
    for(const topic of searchTopics(q)){
      await env.DB.prepare("INSERT INTO user_interest_signals(user_id,topic_key,score) VALUES(?,?,1.5) ON CONFLICT(user_id,topic_key) DO UPDATE SET score=CASE WHEN user_interest_signals.updated_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-6 hours') THEN MIN(100,user_interest_signals.score+1.5) ELSE user_interest_signals.score END,updated_at=CASE WHEN user_interest_signals.updated_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-6 hours') THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE user_interest_signals.updated_at END")
        .bind(viewerId,topic).run();
    }
  }
  const cacheKey="search:"+await digest(kind+":"+q.toLowerCase()+":"+limit+":"+(viewerId||"anonymous"));
  const cached=await cacheGet(env,cacheKey);
  if(cached)return json({success:true,data:cached,source:"cache"});
  // AutoRAG does not provide a guaranteed cross-entity authorization contract.
  // Verify both posts and marketplace records directly in Supabase for "all" searches.
  if(kind==="all"){
    const fallback=await fallbackSearch(env,url,q,kind,limit,viewerId);
    await cachePut(env,cacheKey,fallback,60);
    return json({success:true,data:fallback,source:"supabase-verified-all"});
  }
  const ai=env.AI,aiSearchName=env.AI_SEARCH_NAME;
  if(!ai||!aiSearchName){
    const fallback=await fallbackSearch(env,url,q,kind,limit,viewerId);
    await cachePut(env,cacheKey,fallback,60);
    return json({success:true,data:fallback,source:"supabase-fallback"});
  }
  let raw:unknown;
  try{raw=await ai.autorag(aiSearchName).search({query:q,rewrite_query:true,max_num_results:limit});}
  catch{
    const fallback=await fallbackSearch(env,url,q,kind,limit,viewerId);
    await cachePut(env,cacheKey,fallback,60);
    return json({success:true,data:fallback,source:"supabase-fallback"});
  }
  const root=asRecord(raw),hits=asRecord(root.hits);
  const rawResults=Array.isArray(root.data)?root.data:Array.isArray(root.results)?root.results:Array.isArray(hits.hits)?hits.hits:[];
  const normalized:SearchHit[]=rawResults.map((rawItem:unknown)=>{
    const item=asRecord(rawItem),metadata=asRecord(item.metadata??item.attributes??item.meta??item._source);
    const content=firstString(item.content,item.text,item.snippet,metadata.content);
    const rawKind=firstString(metadata.kind,metadata.entity_type,metadata.type,"post").toLowerCase();
    const entityKind=rawKind.includes("service")?"service":rawKind.includes("listing")||rawKind.includes("product")||rawKind.includes("marketplace")?"listing":rawKind.includes("post")?"post":rawKind;
    const cover=firstString(metadata.cover_url,metadata.image_url,metadata.thumbnail_url)||null;
    return {
      id:firstString(metadata.id,metadata.entity_id,item.id,item._id),kind:entityKind,
      title:firstString(metadata.title,metadata.name,content.slice(0,100),"Search result"),
      subtitle:firstString(metadata.subtitle,metadata.username,metadata.location),cover,
      meta:firstString(metadata.meta),is_demo:metadata.is_demo===true||metadata.is_demo===1,
      score:item.score??item._score??null,snippet:content.slice(0,320),
    };
  }).filter(item=>item.id.length>0&&(
    (kind==="home"&&item.kind==="post")||
    (kind==="market"&&item.kind==="listing")||
    (kind==="services"&&item.kind==="service")
  ));
  const ids=[...new Set(normalized.map(item=>item.id))].slice(0,limit);
  if(!ids.length){const fallback=await fallbackSearch(env,url,q,kind,limit,viewerId);await cachePut(env,cacheKey,fallback,60);return json({success:true,data:fallback,source:"supabase-fallback"});}
  const placeholders=ids.map(()=>"?").join(",");
  let verified:SearchHit[]=[];
  const hitMap=new Map(normalized.map(item=>[item.id,item]));
  if(kind==="post"||kind==="home"){
    const rows=await env.DB.prepare(`SELECT p.id,p.content,p.post_type,p.created_at,p.author_id,u.username,u.display_name,u.avatar_url
      FROM posts p JOIN users u ON u.id=p.author_id
      WHERE p.id IN (${placeholders}) AND p.status='published' AND p.deleted_at IS NULL AND p.visibility='public'
      AND u.account_status='active' AND u.banned=0 AND u.deleted_at IS NULL
      AND (? IS NULL OR NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=? AND b.blocked_id=p.author_id) OR (b.blocker_id=p.author_id AND b.blocked_id=?)))`).bind(...ids,viewerId,viewerId,viewerId).all();
    verified=(rows.results as Array<Record<string,unknown>>).map(row=>{
      const hit=hitMap.get(String(row.id)),content=firstString(row.content,hit?.title,"Post");
      return {id:String(row.id),kind:"post",title:content.slice(0,100),
        subtitle:firstString(row.username?"@"+String(row.username):"",hit?.subtitle),cover:hit?.cover??null,
        meta:row.created_at?new Date(String(row.created_at)).toLocaleDateString():"",
        is_demo:hit?.is_demo??false,score:hit?.score??null,snippet:hit?.snippet??""};
    });
  }else{
    const rows=await env.DB.prepare(`SELECT s.* FROM public_marketplace_search s
      JOIN marketplace_listings l ON l.id=s.listing_id JOIN users u ON u.id=l.seller_id
      WHERE s.listing_id IN (${placeholders}) AND l.status='active' AND l.deleted_at IS NULL
      AND l.moderation_status='approved' AND u.account_status='active' AND u.banned=0 AND u.deleted_at IS NULL
      AND (l.hide_from_friends=0 OR ? IS NULL OR NOT EXISTS(SELECT 1 FROM friendships fr WHERE (fr.user_a_id=? AND fr.user_b_id=l.seller_id) OR (fr.user_a_id=l.seller_id AND fr.user_b_id=?)))
      AND (? IS NULL OR NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=? AND b.blocked_id=l.seller_id) OR (b.blocker_id=l.seller_id AND b.blocked_id=?)))`).bind(...ids,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId).all();
    verified=(rows.results as Array<Record<string,unknown>>).map(row=>{
      const hit=hitMap.get(String(row.listing_id)),listingType=firstString(row.listing_type,hit?.kind,"listing").toLowerCase();
      const entityKind=listingType.includes("service")?"service":"listing";
      let images:string[]=[];
      if(Array.isArray(row.images))images=row.images.filter((value):value is string=>typeof value==="string");
      else if(typeof row.images==="string"){
        try{const parsed:unknown=JSON.parse(row.images);images=Array.isArray(parsed)?parsed.filter((value):value is string=>typeof value==="string"):row.images.split(",");}
        catch{images=row.images.split(",");}
      }
      const price=row.price_amount??row.price??null,currency=firstString(row.currency_code,"XAF");
      return {id:String(row.listing_id),kind:entityKind,
        title:firstString(row.product_title,row.title,hit?.title,"Marketplace item"),
        subtitle:firstString(row.location_city,row.location_region,row.country_code,hit?.subtitle),
        cover:firstString(row.image_url,images[0],hit?.cover)||null,
        meta:price===null?firstString(hit?.meta):`${Number(price).toLocaleString()} ${currency}`,
        is_demo:row.is_demo===true||row.is_demo===1||hit?.is_demo===true,
        score:hit?.score??null,snippet:hit?.snippet??""};
    }).filter(item=>kind==="all"||kind==="market"||(kind==="services"&&item.kind==="service")||
      (kind==="listing"&&item.kind==="listing")||(kind==="service"&&item.kind==="service"));
  }
  if(!verified.length){const fallback=await fallbackSearch(env,url,q,kind,limit,viewerId);await cachePut(env,cacheKey,fallback,60);return json({success:true,data:fallback,source:"supabase-fallback"});}
  // Supabase does not guarantee the same row order as AutoRAG. Restore semantic
  // relevance order after authorization and visibility checks.
  const relevanceOrder=new Map(ids.map((id,index)=>[id,index]));
  verified.sort((a,b)=>(relevanceOrder.get(a.id)??Number.MAX_SAFE_INTEGER)-(relevanceOrder.get(b.id)??Number.MAX_SAFE_INTEGER));
  await cachePut(env,cacheKey,verified,60);
  return json({success:true,data:verified,source:"ai-search"});
}
