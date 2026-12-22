import type { SupabaseDatabase } from "./supabase-db.js";
import type { Env, User } from "./types.js";
import { uuid } from "./security.js";
import { extractMediaKey, hydratePosts } from "./media.js";

type RouteContext = { url: URL; path: string; method: string; user: User | null };
const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const fail = (message: string, status = 400) => json({ success: false, error: message }, status);
const str = (v: unknown, max = 500) => typeof v === "string" ? v.trim().slice(0, max) : "";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function body(request: Request): Promise<Record<string, unknown> | null> {
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") return null;
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > 32_000) return null;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 32_000) return null;
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch { return null; }
}

const INTEREST_STOP_WORDS = new Set(["about","after","again","also","because","been","before","being","between","could","from","have","here","into","just","more","most","much","only","other","over","same","some","such","than","that","their","them","then","there","these","they","this","those","through","under","very","what","when","where","which","while","with","would","your","you","the","and","for","are","was","were","has","had","but","not","you","our","out","all","can","will","who","how","why","its","it's","his","her","she","him","they","them","una","les","des","dans","pour","avec","sur","est","sont","une","que","qui","pas","plus","tout","vous","nous","aux","par","comme","mais","donc"]);
function extractInterestTopics(value: unknown): string[] {
  if (typeof value !== "string") return [];
  return [...new Set(value.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, " ").split(/\s+/)
    .filter(token => token.length >= 3 && token.length <= 28 && !INTEREST_STOP_WORDS.has(token) && !/^\d+$/.test(token)))].slice(0, 8);
}

async function applyInterestSignal(db: SupabaseDatabase, userId: string, content: unknown, weight: number): Promise<void> {
  const topics = extractInterestTopics(content);
  for (const topic of topics) {
    await db.prepare("INSERT INTO user_interest_signals(user_id,topic_key,score) VALUES(?,?,?) ON CONFLICT(user_id,topic_key) DO UPDATE SET score=MAX(-100,MIN(100,user_interest_signals.score+excluded.score)),updated_at=" + NOW)
      .bind(userId,topic,weight/Math.max(1,topics.length)).run();
  }
}

const PROFILE_SELECT = "u.id,u.username,u.display_name,u.avatar_url,u.bio,u.location_city,u.occupation,u.created_at";

async function canViewProfile(db: SupabaseDatabase, viewerId: string | null, profileId: string, visibility: string): Promise<boolean> {
  if (viewerId === profileId) return true;
  if (!viewerId) return visibility === "public";
  const blocked = await db.prepare("SELECT 1 FROM user_blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?)").bind(viewerId,profileId,profileId,viewerId).first();
  if (blocked) return false;
  if (visibility === "public") return true;
  if (visibility === "followers") return !!(await db.prepare("SELECT 1 FROM user_follows WHERE follower_id=? AND following_id=?").bind(viewerId, profileId).first());
  if (visibility === "private") {
    const [a,b] = [viewerId,profileId].sort();
    return !!(await db.prepare("SELECT 1 FROM friendships WHERE user_a_id=? AND user_b_id=?").bind(a,b).first());
  }
  return false;
}

async function canViewPost(db: SupabaseDatabase, viewerId: string | null, authorId: string, visibility: string): Promise<boolean> {
  if (viewerId === authorId) return true;
  if (viewerId) {
    const blocked = await db.prepare("SELECT 1 FROM user_blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?)").bind(viewerId,authorId,authorId,viewerId).first();
    if (blocked) return false;
  }
  if (visibility === "public") return true;
  if (!viewerId) return false;
  if (visibility === "followers") {
    return !!(await db.prepare("SELECT 1 FROM user_follows WHERE follower_id=? AND following_id=?").bind(viewerId, authorId).first());
  }
  if (visibility === "friends") {
    const [a, b] = [viewerId, authorId].sort();
    return !!(await db.prepare("SELECT 1 FROM friendships WHERE user_a_id=? AND user_b_id=?").bind(a, b).first());
  }
  return false;
}

export async function handleSocialRoutes(request: Request, env: Env, context: RouteContext): Promise<Response | null> {
  const { url, path, method, user } = context;


  if (path === "/api/feed" && method === "GET") {
    const viewerId = user?.id || null;
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 20), 1), 40);
    const offset = Math.min(Math.max(Number(url.searchParams.get("offset") || 0), 0), 500);
    const feedType = str(url.searchParams.get("type"), 12) || "all";
    const feedScope = str(url.searchParams.get("scope"), 16) || "for_you";
    if (!["all", "videos", "posts"].includes(feedType)) return fail("Invalid feed type");
    if (!["for_you", "following"].includes(feedScope)) return fail("Invalid feed scope");
    const rows = await env.DB.prepare(`SELECT p.*,u.username,u.display_name,u.avatar_url,u.is_premium,
      (SELECT COUNT(*) FROM post_reactions r WHERE r.post_id=p.id AND r.reaction_type='like') AS likes_count,
      (SELECT COUNT(*) FROM post_comments c WHERE c.post_id=p.id AND c.status='published' AND c.deleted_at IS NULL) AS comments_count,
      (SELECT COUNT(*) FROM post_shares s WHERE s.post_id=p.id) AS shares_count,
      CASE WHEN ? IS NULL THEN 0 WHEN p.author_id=? THEN 130
        WHEN EXISTS(SELECT 1 FROM user_follows f WHERE f.follower_id=? AND f.following_id=p.author_id) THEN 100
        WHEN EXISTS(SELECT 1 FROM user_follows f WHERE f.follower_id=p.author_id AND f.following_id=?) THEN 76
        WHEN EXISTS(SELECT 1 FROM friendships fr WHERE (fr.user_a_id=? AND fr.user_b_id=p.author_id) OR (fr.user_a_id=p.author_id AND fr.user_b_id=?)) THEN 82
        WHEN EXISTS(SELECT 1 FROM user_follows f1 JOIN user_follows f2 ON f2.follower_id=f1.following_id WHERE f1.follower_id=? AND f2.following_id=p.author_id) THEN 48
        ELSE 0 END AS relationship_score,
      COALESCE((SELECT SUM(i.score) FROM user_interest_signals i
        WHERE i.user_id=? AND i.score>0 AND instr(lower(COALESCE(p.content,'')),i.topic_key)>0),0) AS interest_score,
      CASE WHEN EXISTS(SELECT 1 FROM user_follows f WHERE f.follower_id=? AND f.following_id=p.author_id) THEN 'Following'
        WHEN EXISTS(SELECT 1 FROM user_follows f WHERE f.follower_id=p.author_id AND f.following_id=?) THEN 'Follows you'
        WHEN EXISTS(SELECT 1 FROM friendships fr WHERE (fr.user_a_id=? AND fr.user_b_id=p.author_id) OR (fr.user_a_id=p.author_id AND fr.user_b_id=?)) THEN 'Friend'
        ELSE 'Suggested for you' END AS feed_reason,
      CASE WHEN EXISTS(SELECT 1 FROM user_follows f WHERE f.follower_id=? AND f.following_id=p.author_id) THEN 1 ELSE 0 END AS is_following_author,
      CASE WHEN EXISTS(SELECT 1 FROM user_follows f WHERE f.follower_id=p.author_id AND f.following_id=?) THEN 1 ELSE 0 END AS is_followed_by_author,
      CASE WHEN EXISTS(SELECT 1 FROM post_reactions r WHERE r.post_id=p.id AND r.user_id=? AND r.reaction_type='like') THEN 1 ELSE 0 END AS is_liked,
      CASE WHEN EXISTS(SELECT 1 FROM post_bookmarks b WHERE b.post_id=p.id AND b.user_id=?) THEN 1 ELSE 0 END AS is_saved,
      v.id AS video_id,v.duration_seconds,v.thumbnail_key,v.hls_key
      FROM posts p JOIN users u ON u.id=p.author_id
      LEFT JOIN video_assets v ON v.post_id=p.id AND v.status='ready'
      WHERE p.status='published' AND p.deleted_at IS NULL
        AND u.account_status='active' AND u.banned=0 AND u.deleted_at IS NULL
        AND (?='all' OR (?='videos' AND p.post_type='video' AND v.id IS NOT NULL) OR (?='posts' AND (p.post_type IS NULL OR p.post_type<>'video')))
        AND (?<>'following' OR p.author_id=? OR EXISTS(SELECT 1 FROM user_follows ff WHERE ff.follower_id=? AND ff.following_id=p.author_id)
          OR EXISTS(SELECT 1 FROM friendships fr WHERE (fr.user_a_id=? AND fr.user_b_id=p.author_id) OR (fr.user_a_id=p.author_id AND fr.user_b_id=?)))
        AND (p.visibility='public' OR p.author_id=? OR (p.visibility='followers' AND EXISTS(SELECT 1 FROM user_follows f WHERE f.follower_id=? AND f.following_id=p.author_id))
          OR (p.visibility='friends' AND EXISTS(SELECT 1 FROM friendships fr WHERE (fr.user_a_id=? AND fr.user_b_id=p.author_id) OR (fr.user_a_id=p.author_id AND fr.user_b_id=?))))
        AND (? IS NULL OR NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=? AND b.blocked_id=p.author_id) OR (b.blocker_id=p.author_id AND b.blocked_id=?)))
        AND (? IS NULL OR NOT EXISTS(SELECT 1 FROM user_feed_post_preferences fp WHERE fp.user_id=? AND fp.post_id=p.id AND fp.preference='not_interested'))
      ORDER BY (relationship_score + interest_score +
        MIN(20,(SELECT COUNT(*) FROM post_reactions r WHERE r.post_id=p.id)*0.4 +
          (SELECT COUNT(*) FROM post_comments c WHERE c.post_id=p.id AND c.status='published' AND c.deleted_at IS NULL)*0.8 +
          (SELECT COUNT(*) FROM post_shares s WHERE s.post_id=p.id)*1.2)) DESC,
        COALESCE(p.published_at,p.created_at) DESC
      LIMIT ? OFFSET ?`)
      .bind(viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,
        feedType,feedType,feedType,feedScope,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,viewerId,limit,offset)
      .all<Record<string, unknown>>();
    const hydrated = await hydratePosts(env, url.origin, rows.results);
    return json({ success: true, data: hydrated, pagination: { limit, offset, has_more: rows.results.length === limit } });
  }

  if (path === "/api/feed/events" && method === "POST") {
    if (!user) return fail("Unauthorized", 401);
    const b = await body(request);
    if (!b) return fail("Valid JSON body required");
    const postId = str(b.post_id, 64);
    const eventType = str(b.event_type, 24);
    const allowed = ["impression", "dwell", "video_watch", "video_complete", "skip", "like", "comment", "save", "share"];
    if (!UUID.test(postId) || !allowed.includes(eventType)) return fail("Invalid feed event");
    const dwellMs = Math.min(Math.max(Math.trunc(Number(b.dwell_ms) || 0), 0), 300000);
    const watchMs = Math.min(Math.max(Math.trunc(Number(b.watch_ms) || 0), 0), 300000);
    const sourceValue = str(b.source,24);
    const source = ["feed","videos","search","profile","shared"].includes(sourceValue) ? sourceValue : "feed";
    const post = await env.DB.prepare("SELECT author_id,visibility,content,post_type,status,deleted_at FROM posts WHERE id=?").bind(postId)
      .first<{author_id:string;visibility:string;content:string;post_type:string;status:string;deleted_at:string|null}>();
    if (!post || post.status !== "published" || post.deleted_at || !(await canViewPost(env.DB,user.id,post.author_id,post.visibility))) return fail("Post not found",404);
    if ((eventType === "video_watch" || eventType === "video_complete") && post.post_type !== "video") return fail("Video engagement requires a video post");
    const recentEvents = await env.DB.prepare("SELECT COUNT(*) AS total FROM post_engagement_events WHERE user_id=? AND created_at>=strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 minute')").bind(user.id).first<{total:number}>();
    if (Number(recentEvents?.total || 0) >= 120) return fail("Too many feed events",429);
    await env.DB.prepare("INSERT INTO post_engagement_events(id,user_id,post_id,event_type,dwell_ms,watch_ms,completed,source) VALUES(?,?,?,?,?,?,?,?)")
      .bind(uuid(),user.id,postId,eventType,dwellMs,watchMs,b.completed===true?1:0,source).run();
    if (eventType === "video_watch" || eventType === "video_complete") {
      await env.DB.prepare("INSERT OR IGNORE INTO video_views(video_id,user_id) SELECT id,? FROM video_assets WHERE post_id=? AND status='ready'")
        .bind(user.id,postId).run();
    }
    let weight = 0;
    if (eventType === "dwell" && dwellMs >= 2500) weight = Math.min(8, 2 + dwellMs / 6000);
    if (eventType === "video_watch" && watchMs >= 3000) weight = Math.min(10, 2 + watchMs / 10000);
    if (eventType === "video_complete" || (eventType === "video_watch" && b.completed === true)) weight = 12;
    if (eventType === "skip") weight = -3;
    if (eventType === "dwell" && dwellMs < 2500) weight = 0;
    if (weight !== 0) {
      const topics = extractInterestTopics(post.content);
      for (const topic of topics) {
        await env.DB.prepare("INSERT INTO user_interest_signals(user_id,topic_key,score) VALUES(?,?,?) ON CONFLICT(user_id,topic_key) DO UPDATE SET score=MAX(-100,MIN(100,user_interest_signals.score+excluded.score)),updated_at=" + NOW)
          .bind(user.id,topic,weight / Math.max(1,topics.length)).run();
      }
    }
    return json({success:true,recorded:true});
  }

  if (path === "/api/me/feed-interests" && (method === "GET" || method === "DELETE")) {
    if (!user) return fail("Unauthorized",401);
    if (method === "DELETE") {
      await env.DB.batch([
        env.DB.prepare("DELETE FROM user_interest_signals WHERE user_id=?").bind(user.id),
        env.DB.prepare("DELETE FROM post_engagement_events WHERE user_id=?").bind(user.id)
      ]);
      return json({success:true,reset:true});
    }
    const interests = await env.DB.prepare("SELECT topic_key,ROUND(score,2) AS score,updated_at FROM user_interest_signals WHERE user_id=? AND score>0 ORDER BY score DESC,updated_at DESC LIMIT 50").bind(user.id).all();
    return json({success:true,data:interests.results});
  }

  const profilePosts = path.match(/^\/api\/profiles\/([^/]+)\/posts$/);
  if (profilePosts && method === "GET") {
    const targetKey = decodeURIComponent(profilePosts[1]);
    const profile = await env.DB.prepare("SELECT id,profile_visibility FROM users WHERE (id=? OR lower(username)=lower(?)) AND account_status='active' AND banned=0 AND deleted_at IS NULL").bind(targetKey,targetKey).first<{ id: string; profile_visibility: string }>();
    if (!profile) return fail("Profile not found", 404);
    const targetId = profile.id;
    if (!(await canViewProfile(env.DB, user?.id || null, targetId, profile.profile_visibility))) return fail("Profile not found", 404);
    const rows = await env.DB.prepare(`SELECT p.*,u.username,u.display_name,u.avatar_url,u.is_premium,
      (SELECT COUNT(*) FROM post_reactions r WHERE r.post_id=p.id) AS likes_count,
      (SELECT COUNT(*) FROM post_comments c WHERE c.post_id=p.id AND c.status='published' AND c.deleted_at IS NULL) AS comments_count
      FROM posts p JOIN users u ON u.id=p.author_id
      WHERE p.author_id=? AND p.status='published' AND p.deleted_at IS NULL
      ORDER BY COALESCE(p.published_at,p.created_at) DESC LIMIT 50`).bind(targetId).all<Record<string, unknown>>();
    const viewerId = user?.id || null;
    let isFollower = false, isFriend = false;
    if (viewerId && viewerId !== targetId) {
      isFollower = !!(await env.DB.prepare("SELECT 1 FROM user_follows WHERE follower_id=? AND following_id=?").bind(viewerId,targetId).first());
      const [a,b] = [viewerId,targetId].sort();
      isFriend = !!(await env.DB.prepare("SELECT 1 FROM friendships WHERE user_a_id=? AND user_b_id=?").bind(a,b).first());
    }
    const visible = rows.results.filter(post => post.visibility === "public" || post.author_id === viewerId || (post.visibility === "followers" && isFollower) || (post.visibility === "friends" && isFriend));
    return json({ success: true, data: await hydratePosts(env,url.origin,visible) });
  }

  const followRoute = path.match(/^\/api\/profiles\/([^/]+)\/(follow|follow-status|followers|following)$/);
  if (followRoute) {
    const targetId = decodeURIComponent(followRoute[1]);
    const suffix = followRoute[2];
    if (!UUID.test(targetId)) return fail("Invalid user id", 400);
    if (suffix === "follow-status" && method === "GET") {
      if (!user) return fail("Unauthorized", 401);
      const [row,pending,friend] = await Promise.all([
        env.DB.prepare("SELECT 1 AS following FROM user_follows WHERE follower_id=? AND following_id=?").bind(user.id,targetId).first(),
        env.DB.prepare("SELECT 1 AS pending FROM friend_requests WHERE requester_id=? AND recipient_id=? AND status='pending'").bind(user.id,targetId).first(),
        env.DB.prepare("SELECT 1 AS friend FROM friendships WHERE user_a_id=? AND user_b_id=?").bind(...[user.id,targetId].sort()).first()
      ]);
      return json({ success: true, following: !!row, request_sent: !!pending, friends: !!friend });
    }
    if (suffix === "count" && method === "GET") {
      const row = await env.DB.prepare("SELECT COUNT(*) AS count FROM user_follows WHERE following_id=?").bind(targetId).first<{ count: number }>();
      return json({ success: true, count: Number(row?.count || 0) });
    }
    if ((suffix === "followers" || suffix === "following") && method === "GET") {
      const profile = await env.DB.prepare("SELECT profile_visibility FROM users WHERE id=? AND deleted_at IS NULL").bind(targetId).first<{ profile_visibility: string }>();
      if (!profile || !(await canViewProfile(env.DB, user?.id || null, targetId, profile.profile_visibility))) return fail("Profile not found", 404);
      const rows = suffix === "followers"
        ? await env.DB.prepare(`SELECT ${PROFILE_SELECT},f.created_at AS followed_at,EXISTS(SELECT 1 FROM user_follows mine WHERE mine.follower_id=? AND mine.following_id=u.id) AS is_followed_by_me FROM user_follows f JOIN users u ON u.id=f.follower_id WHERE f.following_id=? AND u.account_status='active' AND u.banned=0 AND u.deleted_at IS NULL ORDER BY f.created_at DESC LIMIT 100`).bind(user?.id || "",targetId).all()
        : await env.DB.prepare(`SELECT ${PROFILE_SELECT},f.created_at AS followed_at,EXISTS(SELECT 1 FROM user_follows mine WHERE mine.follower_id=? AND mine.following_id=u.id) AS is_followed_by_me FROM user_follows f JOIN users u ON u.id=f.following_id WHERE f.follower_id=? AND u.account_status='active' AND u.banned=0 AND u.deleted_at IS NULL ORDER BY f.created_at DESC LIMIT 100`).bind(user?.id || "",targetId).all();
      return json({ success: true, data: rows.results });
    }
    if (suffix === "follow" && (method === "POST" || method === "DELETE")) {
      if (!user) return fail("Unauthorized", 401);
      if (targetId === user.id) return fail("You cannot follow yourself", 400);
      const target = await env.DB.prepare("SELECT id,profile_visibility FROM users WHERE id=? AND account_status='active' AND banned=0 AND deleted_at IS NULL").bind(targetId).first<{ id: string; profile_visibility: string }>();
      if (!target) return fail("Profile not found", 404);
      const blocked = await env.DB.prepare("SELECT 1 FROM user_blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?)").bind(user.id, targetId, targetId, user.id).first();
      if (blocked) return fail("This follow is unavailable", 403);
      if (target.profile_visibility === "private") {
        const alreadyFollowing = await env.DB.prepare("SELECT 1 FROM user_follows WHERE follower_id=? AND following_id=?").bind(user.id,targetId).first();
        if (method === "DELETE") {
          await env.DB.batch([
            env.DB.prepare("UPDATE friend_requests SET status='cancelled',responded_at="+NOW+",updated_at="+NOW+" WHERE requester_id=? AND recipient_id=? AND status='pending'").bind(user.id,targetId),
            env.DB.prepare("DELETE FROM user_follows WHERE follower_id=? AND following_id=?").bind(user.id,targetId),
            env.DB.prepare("DELETE FROM friendships WHERE user_a_id=? AND user_b_id=?").bind(...[user.id,targetId].sort())
          ]);
          return json({success:true,following:false,request_sent:false,friends:false});
        }
        if (alreadyFollowing) return json({success:true,following:true,request_sent:false});
        const existing = await env.DB.prepare("SELECT id FROM friend_requests WHERE requester_id=? AND recipient_id=? AND status='pending'").bind(user.id,targetId).first();
        if (existing) return json({success:true,following:false,request_sent:true});
        const requestId=uuid();
        await env.DB.prepare("INSERT INTO friend_requests(id,requester_id,recipient_id,status) VALUES(?,?,?,'pending')").bind(requestId,user.id,targetId).run();
        return json({success:true,following:false,request_sent:true},201);
      }
      if (method === "POST") {
        const result = await env.DB.prepare("INSERT OR IGNORE INTO user_follows(follower_id,following_id) VALUES(?,?)").bind(user.id, targetId).run();
        const reverse = await env.DB.prepare("SELECT 1 FROM user_follows WHERE follower_id=? AND following_id=?").bind(targetId,user.id).first();
        if (reverse) {
          const [a,b] = [user.id,targetId].sort();
          await env.DB.prepare("INSERT OR IGNORE INTO friendships(user_a_id,user_b_id,source_request_id) VALUES(?,?,NULL)").bind(a,b).run();
        }
        return json({ success: true, following: true, friends: !!reverse });
      }
      await env.DB.batch([
        env.DB.prepare("DELETE FROM user_follows WHERE follower_id=? AND following_id=?").bind(user.id, targetId),
        env.DB.prepare("DELETE FROM friendships WHERE user_a_id=? AND user_b_id=?").bind(...[user.id,targetId].sort())
      ]);
      return json({ success: true, following: false, friends: false });
    }
  }

  const followCount = path.match(/^\/api\/profiles\/([^/]+)\/(followers|following)\/count$/);
  if (followCount && method === "GET") {
    const id = decodeURIComponent(followCount[1]);
    if (!UUID.test(id)) return fail("Invalid user id", 400);
    const column = followCount[2] === "followers" ? "following_id" : "follower_id";
    const row = await env.DB.prepare("SELECT COUNT(*) AS count FROM user_follows WHERE " + column + "=?").bind(id).first<{ count: number }>();
    return json({ success: true, count: Number(row?.count || 0) });
  }

  if (path === "/api/me/social-summary" && method === "GET") {
    if (!user) return fail("Unauthorized", 401);
    const [followers, following, liked, saved] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS n FROM user_follows WHERE following_id=?").bind(user.id).first<{ n: number }>(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM user_follows WHERE follower_id=?").bind(user.id).first<{ n: number }>(),
      env.DB.prepare("SELECT post_id FROM post_reactions WHERE user_id=? AND reaction_type='like' ORDER BY created_at DESC LIMIT 500").bind(user.id).all<{ post_id: string }>(),
      env.DB.prepare("SELECT post_id FROM post_bookmarks WHERE user_id=? ORDER BY created_at DESC LIMIT 500").bind(user.id).all<{ post_id: string }>(),
    ]);
    return json({ success: true, data: { followers_count: Number(followers?.n || 0), following_count: Number(following?.n || 0), liked_post_ids: liked.results.map(x => x.post_id), saved_post_ids: saved.results.map(x => x.post_id) } });
  }

  if (path === "/api/me/friends" && method === "GET") {
    if (!user) return fail("Unauthorized", 401);
    const rows = await env.DB.prepare(`SELECT ${PROFILE_SELECT} FROM friendships f JOIN users u ON u.id=CASE WHEN f.user_a_id=? THEN f.user_b_id ELSE f.user_a_id END WHERE f.user_a_id=? OR f.user_b_id=? ORDER BY f.created_at DESC LIMIT 100`).bind(user.id, user.id, user.id).all();
    return json({ success: true, data: rows.results });
  }
  if (path === "/api/me/follow-requests" && method === "GET") {
    if (!user) return fail("Unauthorized", 401);
    const rows = await env.DB.prepare(`SELECT fr.id AS request_id,fr.requester_id AS id,u.username,u.display_name,u.avatar_url,u.bio,fr.created_at FROM friend_requests fr JOIN users u ON u.id=fr.requester_id WHERE fr.recipient_id=? AND fr.status='pending' ORDER BY fr.created_at DESC LIMIT 100`).bind(user.id).all();
    return json({ success: true, data: rows.results });
  }
  const friendAction = path.match(/^\/api\/me\/follow-requests\/([^/]+)(?:\/(accept))?$/);
  if (friendAction && (method === "POST" || method === "DELETE")) {
    if (!user) return fail("Unauthorized", 401);
    const requesterId = decodeURIComponent(friendAction[1]);
    if (!UUID.test(requesterId) || requesterId === user.id) return fail("Invalid request", 400);
    const req = await env.DB.prepare("SELECT id FROM friend_requests WHERE requester_id=? AND recipient_id=? AND status='pending'").bind(requesterId, user.id).first<{ id: string }>();
    if (!req) return fail("Follow request not found", 404);
    if (method === "DELETE") {
      await env.DB.prepare("UPDATE friend_requests SET status='rejected',responded_at=" + NOW + ",updated_at=" + NOW + " WHERE id=?").bind(req.id).run();
      return json({ success: true });
    }
    if (friendAction[2] !== "accept") return fail("Unknown action", 404);
    const [a, b] = [requesterId, user.id].sort();
    await env.DB.batch([
      env.DB.prepare("UPDATE friend_requests SET status='accepted',responded_at=" + NOW + ",updated_at=" + NOW + " WHERE id=?").bind(req.id),
      env.DB.prepare("INSERT OR IGNORE INTO user_follows(follower_id,following_id) VALUES(?,?)").bind(requesterId,user.id),
      env.DB.prepare("INSERT OR IGNORE INTO friendships(user_a_id,user_b_id,source_request_id) VALUES(?,?,?)").bind(a, b, req.id),
    ]);
    return json({ success: true });
  }

  if (path === "/api/saved/folders" && (method === "GET" || method === "POST")) {
    if (!user) return fail("Unauthorized", 401);
    if (method === "GET") {
      const rows = await env.DB.prepare(`SELECT f.id,f.name,f.created_at,f.updated_at,COUNT(i.post_id) AS item_count
        FROM post_saved_folders f LEFT JOIN post_saved_folder_items i ON i.folder_id=f.id AND i.user_id=f.user_id
        WHERE f.user_id=? GROUP BY f.id ORDER BY f.created_at ASC`).bind(user.id).all();
      return json({ success: true, data: rows.results });
    }
    const b = await body(request); if (!b) return fail("Valid JSON body required");
    const name = str(b.name, 40).trim();
    if (name.length < 2) return fail("Folder name must contain 2 to 40 characters");
    const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM post_saved_folders WHERE user_id=?").bind(user.id).first<{n:number}>();
    if (Number(count?.n || 0) >= 50) return fail("You can create up to 50 saved folders", 409);
    const id = uuid();
    try {
      await env.DB.prepare("INSERT INTO post_saved_folders(id,user_id,name) VALUES(?,?,?)").bind(id,user.id,name).run();
    } catch { return fail("A folder with that name already exists", 409); }
    return json({ success: true, data: { id, name, item_count: 0 } }, 201);
  }
  const savedFolder = path.match(/^\/api\/saved\/folders\/([^/]+)(?:\/(posts))?$/);
  if (savedFolder) {
    if (!user) return fail("Unauthorized", 401);
    const folderId = decodeURIComponent(savedFolder[1]);
    if (!UUID.test(folderId)) return fail("Invalid folder id");
    const folder = await env.DB.prepare("SELECT id,name FROM post_saved_folders WHERE id=? AND user_id=?").bind(folderId,user.id).first<{id:string;name:string}>();
    if (!folder) return fail("Saved folder not found", 404);
    if (savedFolder[2] === "posts" && method === "GET") {
      const rows = await env.DB.prepare(`SELECT p.*,u.username,u.display_name,u.avatar_url,v.id AS video_id,v.duration_seconds
        FROM post_saved_folder_items i JOIN posts p ON p.id=i.post_id JOIN users u ON u.id=p.author_id LEFT JOIN video_assets v ON v.post_id=p.id AND v.status='ready'
        WHERE i.folder_id=? AND i.user_id=? AND p.status='published' AND p.deleted_at IS NULL
        AND (p.visibility='public' OR p.author_id=? OR (p.visibility='followers' AND EXISTS(SELECT 1 FROM user_follows f WHERE f.follower_id=? AND f.following_id=p.author_id))
          OR (p.visibility='friends' AND EXISTS(SELECT 1 FROM friendships fr WHERE (fr.user_a_id=? AND fr.user_b_id=p.author_id) OR (fr.user_a_id=p.author_id AND fr.user_b_id=?))))
        AND NOT EXISTS(SELECT 1 FROM user_blocks bl WHERE (bl.blocker_id=? AND bl.blocked_id=p.author_id) OR (bl.blocker_id=p.author_id AND bl.blocked_id=?))
        ORDER BY i.created_at DESC LIMIT 200`).bind(folderId,user.id,user.id,user.id,user.id,user.id,user.id,user.id).all();
      return json({ success: true, folder, data: await hydratePosts(env,url.origin,rows.results as Array<Record<string,unknown>>) });
    }
    if (savedFolder[2]) return fail("Method not allowed", 405);
    if (method === "PATCH") {
      const b = await body(request); if (!b) return fail("Valid JSON body required");
      const name = str(b.name,40).trim();
      if (name.length < 2) return fail("Folder name must contain 2 to 40 characters");
      try { await env.DB.prepare("UPDATE post_saved_folders SET name=?,updated_at=" + NOW + " WHERE id=? AND user_id=?").bind(name,folderId,user.id).run(); }
      catch { return fail("A folder with that name already exists",409); }
      return json({ success:true,data:{id:folderId,name} });
    }
    if (method === "DELETE") {
      await env.DB.prepare("DELETE FROM post_saved_folders WHERE id=? AND user_id=?").bind(folderId,user.id).run();
      return json({success:true});
    }
    return fail("Method not allowed",405);
  }

  if (path === "/api/posts" && method === "POST") {
    if (!user) return fail("Unauthorized", 401);
    const b = await body(request);
    if (!b) return fail("Valid JSON body required");
    const content = str(b.content, 1000);
    const postType = str(b.post_type, 20) || "text";
    const visibility = str(b.visibility, 20) || "public";
    if (!["text", "image", "colored"].includes(postType)) return fail("Invalid post type");
    if (!["public", "followers", "friends", "private"].includes(visibility)) return fail("Invalid post visibility");

    const rawMedia = Array.isArray(b.media_items) ? b.media_items : [];
    if (rawMedia.length > 15) return fail("A post can contain no more than 15 attachments");
    if (!content && rawMedia.length === 0) return fail("Write something or add media");

    const mediaRows: Array<{ key: string; type: string; mime: string; size: number | null; position: number }> = [];
    for (let index = 0; index < rawMedia.length; index += 1) {
      const item = rawMedia[index];
      if (!item || typeof item !== "object" || Array.isArray(item)) return fail("Invalid post attachment");
      const media = item as Record<string, unknown>;
      const mediaUrl = str(media.url, 2048);
      const mediaType = str(media.media_type, 20);
      const mimeType = str(media.mime_type, 150) || "application/octet-stream";
      const fileSize = media.file_size_bytes == null ? null : Number(media.file_size_bytes);
      if (!mediaUrl || !["image", "document"].includes(mediaType) ||
          (fileSize !== null && (!Number.isSafeInteger(fileSize) || fileSize < 1 || fileSize > 100 * 1024 * 1024))) {
        return fail("Invalid post attachment metadata");
      }
      const key = await extractMediaKey(mediaUrl, env, url);
      if (!key || !key.startsWith("posts/" + user.id + "/")) return fail("Post attachment is invalid or expired", 400);
      mediaRows.push({ key, type: mediaType, mime: mimeType, size: fileSize, position: index });
    }

    const postId = uuid();
    const statements = [
      env.DB.prepare("INSERT INTO posts(id,author_id,content,post_type,visibility,status,comments_enabled,published_at,background_id,feeling,feeling_emoji,feeling_kind) VALUES(?,?,?,?,?,'published',true,now(),?,?,?,?)")
        .bind(postId, user.id, content || null, postType, visibility,
          str(b.background_id, 80) || null, str(b.feeling, 100) || null,
          str(b.feeling_emoji, 24) || null, str(b.feeling_kind, 20) || null),
      ...mediaRows.map(media => env.DB.prepare(
        "INSERT INTO post_media(id,post_id,media_type,r2_object_key,mime_type,file_size_bytes,position) VALUES(?,?,?,?,?,?,?)"
      ).bind(uuid(), postId, media.type, media.key, media.mime, media.size, media.position)),
    ];
    const tagged = Array.isArray(b.tagged_user_ids)
      ? [...new Set(b.tagged_user_ids.filter((id): id is string => typeof id === "string" && UUID.test(id)))].slice(0, 20)
      : [];
    for (const taggedUserId of tagged) {
      if (taggedUserId !== user.id) {
        statements.push(env.DB.prepare(
          "INSERT INTO post_tagged_users(post_id,tagged_user_id,tagged_by_user_id) VALUES(?,?,?)"
        ).bind(postId, taggedUserId, user.id));
      }
    }
    await env.DB.batch(statements);
    return json({ success: true, id: postId }, 201);
  }

  const postRoute = path.match(/^\/api\/posts\/([^/]+)(?:\/(like|my-state|save|comments|share|archive|restore|not-interested))?$/);
  if (postRoute) {
    const postId = decodeURIComponent(postRoute[1]);
    const action = postRoute[2] || "";
    if (action === "" && method === "GET") {
      const post = await env.DB.prepare(`SELECT p.*,u.username,u.display_name,u.avatar_url,u.is_premium,
        (SELECT COUNT(*) FROM post_reactions r WHERE r.post_id=p.id) AS likes_count,
        (SELECT COUNT(*) FROM post_comments c WHERE c.post_id=p.id AND c.status='published' AND c.deleted_at IS NULL) AS comments_count
        FROM posts p JOIN users u ON u.id=p.author_id WHERE p.id=? AND p.status='published' AND p.deleted_at IS NULL
        AND u.account_status='active' AND u.banned=0 AND u.deleted_at IS NULL`).bind(postId).first<Record<string, unknown> & { author_id: string; visibility: string }>();
      if (!post || !(await canViewPost(env.DB, user?.id || null, post.author_id, post.visibility))) return fail("Post not found", 404);
      const [hydrated] = await hydratePosts(env,url.origin,[post]);
      return json({ success: true, data: hydrated });
    }
    if (action === "comments" && method === "GET") {
      const post = await env.DB.prepare("SELECT author_id,visibility,status,deleted_at,content FROM posts WHERE id=?").bind(postId).first<{ author_id: string; visibility: string; status: string; deleted_at: string | null; content: string }>();
      if (!post || post.status !== "published" || post.deleted_at || !(await canViewPost(env.DB, user?.id || null, post.author_id, post.visibility))) return fail("Post not found", 404);
      const rows = await env.DB.prepare(`SELECT c.id,c.post_id,c.content AS body,c.author_id AS user_id,c.created_at,c.status AS moderation_status,u.username,u.avatar_url FROM post_comments c JOIN users u ON u.id=c.author_id WHERE c.post_id=? AND c.status='published' AND c.deleted_at IS NULL ORDER BY c.created_at ASC LIMIT 200`).bind(postId).all();
      return json({ success: true, data: rows.results });
    }
    if (action === "comments" && method === "POST") {
      if (!user) return fail("Unauthorized", 401);
      const b = await body(request); if (!b) return fail("Valid JSON body required");
      const content = str(b.body, 2000);
      if (!content) return fail("Comment cannot be empty");
      const post = await env.DB.prepare("SELECT author_id,visibility,comments_enabled,status,deleted_at,content FROM posts WHERE id=?").bind(postId).first<{ author_id: string; visibility: string; comments_enabled: number; status: string; deleted_at: string | null; content: string }>();
      if (!post || post.status !== "published" || post.deleted_at || !post.comments_enabled || !(await canViewPost(env.DB, user.id, post.author_id, post.visibility))) return fail("Comments are unavailable", 404);
      const id = uuid();
      await env.DB.prepare("INSERT INTO post_comments(id,post_id,author_id,content) VALUES(?,?,?,?)").bind(id, postId, user.id, content).run();
      await applyInterestSignal(env.DB,user.id,post.content,9);
      return json({ success: true, id }, 201);
    }
    if (action === "not-interested" && method === "POST") {
      if (!user) return fail("Unauthorized", 401);
      const b = await body(request);
      const preference = str(b?.preference, 30) || "not_interested";
      if (!["interested", "not_interested"].includes(preference)) return fail("Invalid feed preference");
      const post = await env.DB.prepare("SELECT author_id,visibility,content FROM posts WHERE id=? AND status='published' AND deleted_at IS NULL").bind(postId).first<{ author_id: string; visibility: string; content: string }>();
      if (!post || !(await canViewPost(env.DB, user.id, post.author_id, post.visibility))) return fail("Post not found", 404);
      await env.DB.prepare("INSERT INTO user_feed_post_preferences(user_id,post_id,preference) VALUES(?,?,?) ON CONFLICT(user_id,post_id) DO UPDATE SET preference=excluded.preference,updated_at=" + NOW)
        .bind(user.id, postId, preference).run();
      await applyInterestSignal(env.DB,user.id,post.content,preference==="not_interested"?-10:4);
      return json({ success: true, preference });
    }
    if (action === "my-state" && method === "GET") {
      if (!user) return fail("Unauthorized", 401);
      const post = await env.DB.prepare("SELECT author_id,visibility,status,deleted_at,content FROM posts WHERE id=?").bind(postId).first<{ author_id: string; visibility: string; status: string; deleted_at: string | null; content: string }>();
      if (!post || post.status !== "published" || post.deleted_at || !(await canViewPost(env.DB, user.id, post.author_id, post.visibility))) return fail("Post not found", 404);
      const [liked, saved] = await Promise.all([
        env.DB.prepare("SELECT 1 FROM post_reactions WHERE post_id=? AND user_id=?").bind(postId, user.id).first(),
        env.DB.prepare("SELECT 1 FROM post_bookmarks WHERE post_id=? AND user_id=?").bind(postId, user.id).first(),
      ]);
      return json({ success: true, liked: !!liked, saved: !!saved, data: { liked: !!liked, saved: !!saved } });
    }
    if (action === "like" && (method === "POST" || method === "DELETE")) {
      if (!user) return fail("Unauthorized", 401);
      const post = await env.DB.prepare("SELECT author_id,visibility,status,deleted_at,content FROM posts WHERE id=?").bind(postId).first<{ author_id: string; visibility: string; status: string; deleted_at: string | null; content: string }>();
      if (!post || post.status !== "published" || post.deleted_at || !(await canViewPost(env.DB, user.id, post.author_id, post.visibility))) return fail("Post not found", 404);
      if (method === "POST") {
        const result = await env.DB.prepare("INSERT OR IGNORE INTO post_reactions(post_id,user_id,reaction_type) VALUES(?,?,'like')").bind(postId, user.id).run();
        if (result.meta.changes) await applyInterestSignal(env.DB,user.id,post.content,7);
      } else {
        const result = await env.DB.prepare("DELETE FROM post_reactions WHERE post_id=? AND user_id=?").bind(postId, user.id).run();
        if (result.meta.changes) await applyInterestSignal(env.DB,user.id,post.content,-4);
      }
      return json({ success: true, liked: method === "POST" });
    }
    if (action === "save" && (method === "POST" || method === "DELETE")) {
      if (!user) return fail("Unauthorized", 401);
      const b = await body(request);
      const folderId = str(b?.folder_id,64);
      const post = await env.DB.prepare("SELECT author_id,visibility,content FROM posts WHERE id=? AND status='published' AND deleted_at IS NULL").bind(postId).first<{ author_id: string; visibility: string; content: string }>();
      if (!post || !(await canViewPost(env.DB, user.id, post.author_id, post.visibility))) return fail("Post not found", 404);
      if (folderId && !UUID.test(folderId)) return fail("Invalid folder id");
      if (folderId && !(await env.DB.prepare("SELECT id FROM post_saved_folders WHERE id=? AND user_id=?").bind(folderId,user.id).first())) return fail("Saved folder not found",404);
      if (method === "POST") {
        const result = await env.DB.prepare("INSERT OR IGNORE INTO post_bookmarks(user_id,post_id) VALUES(?,?)").bind(user.id, postId).run();
        if (folderId) await env.DB.prepare("INSERT OR IGNORE INTO post_saved_folder_items(user_id,folder_id,post_id) VALUES(?,?,?)").bind(user.id,folderId,postId).run();
        if (result.meta.changes) await applyInterestSignal(env.DB,user.id,post.content,12);
      } else if (folderId) {
        await env.DB.prepare("DELETE FROM post_saved_folder_items WHERE user_id=? AND folder_id=? AND post_id=?").bind(user.id,folderId,postId).run();
      } else {
        const result = await env.DB.prepare("DELETE FROM post_bookmarks WHERE user_id=? AND post_id=?").bind(user.id, postId).run();
        await env.DB.prepare("DELETE FROM post_saved_folder_items WHERE user_id=? AND post_id=?").bind(user.id,postId).run();
        if (result.meta.changes) await applyInterestSignal(env.DB,user.id,post.content,-5);
      }
      return json({ success: true, saved: method === "POST", folder_id: folderId || null });
    }
    if (action === "share" && method === "POST") {
      if (!user) return fail("Unauthorized", 401);
      const b = await body(request);
      const visibility = str(b?.visibility, 20) || "public";
      if (!["public", "followers", "friends", "private"].includes(visibility)) return fail("Invalid share visibility");
      const post = await env.DB.prepare("SELECT author_id,visibility,content FROM posts WHERE id=? AND status='published' AND deleted_at IS NULL").bind(postId).first<{ author_id: string; visibility: string; content: string }>();
      if (!post || !(await canViewPost(env.DB, user.id, post.author_id, post.visibility))) return fail("Post not found", 404);
      const result = await env.DB.prepare("INSERT OR IGNORE INTO post_shares(id,post_id,user_id,share_message,visibility) VALUES(?,?,?,?,?)").bind(uuid(), postId, user.id, str(b?.message, 500) || null, visibility).run();
      if (result.meta.changes) await applyInterestSignal(env.DB,user.id,post.content,14);
      return json({ success: true });
    }
    if (action === "archive" && method === "POST") {
      if (!user) return fail("Unauthorized", 401);
      const r = await env.DB.prepare("UPDATE posts SET status='archived' WHERE id=? AND author_id=? AND status='published' AND deleted_at IS NULL").bind(postId, user.id).run();
      return r.meta.changes ? json({ success: true }) : fail("Post not found", 404);
    }
    if (action === "restore" && method === "POST") {
      if (!user) return fail("Unauthorized", 401);
      const r = await env.DB.prepare("UPDATE posts SET status='published',published_at=COALESCE(published_at," + NOW + ") WHERE id=? AND author_id=? AND status='archived' AND deleted_at IS NULL").bind(postId, user.id).run();
      return r.meta.changes ? json({ success: true }) : fail("Archived post not found", 404);
    }
    if (action === "" && method === "DELETE") {
      if (!user) return fail("Unauthorized", 401);
      const r = await env.DB.prepare("UPDATE posts SET status='removed',deleted_at=" + NOW + " WHERE id=? AND author_id=? AND deleted_at IS NULL").bind(postId, user.id).run();
      return r.meta.changes ? json({ success: true }) : fail("Post not found", 404);
    }
  }

  if (path === "/api/posts/saved" && method === "GET") {
    if (!user) return fail("Unauthorized", 401);
    const rows = await env.DB.prepare(`SELECT p.*,u.username,u.display_name,u.avatar_url,v.id AS video_id,v.duration_seconds FROM post_bookmarks b JOIN posts p ON p.id=b.post_id JOIN users u ON u.id=p.author_id LEFT JOIN video_assets v ON v.post_id=p.id AND v.status='ready' WHERE b.user_id=? AND p.status='published' AND p.deleted_at IS NULL AND (p.visibility='public' OR p.author_id=? OR (p.visibility='followers' AND EXISTS(SELECT 1 FROM user_follows f WHERE f.follower_id=? AND f.following_id=p.author_id)) OR (p.visibility='friends' AND EXISTS(SELECT 1 FROM friendships fr WHERE (fr.user_a_id=? AND fr.user_b_id=p.author_id) OR (fr.user_a_id=p.author_id AND fr.user_b_id=?)))) AND NOT EXISTS(SELECT 1 FROM user_blocks bl WHERE (bl.blocker_id=? AND bl.blocked_id=p.author_id) OR (bl.blocker_id=p.author_id AND bl.blocked_id=?)) ORDER BY b.created_at DESC LIMIT 100`).bind(user.id,user.id,user.id,user.id,user.id,user.id,user.id).all();
    return json({ success: true, data: await hydratePosts(env,url.origin,rows.results as Array<Record<string,unknown>>) });
  }
  if (path === "/api/posts/mine" && method === "GET") {
    if (!user) return fail("Unauthorized", 401);
    const rows = await env.DB.prepare(`SELECT p.*,(SELECT COUNT(*) FROM post_reactions r WHERE r.post_id=p.id) AS likes_count,(SELECT COUNT(*) FROM post_comments c WHERE c.post_id=p.id AND c.status='published' AND c.deleted_at IS NULL) AS comments_count FROM posts p WHERE p.author_id=? AND p.deleted_at IS NULL AND p.status IN ('published','draft') ORDER BY p.created_at DESC LIMIT 100`).bind(user.id).all();
    return json({ success: true, data: await hydratePosts(env,url.origin,rows.results as Array<Record<string,unknown>>) });
  }
  if (path === "/api/posts/archived" && method === "GET") {
    if (!user) return fail("Unauthorized", 401);
    const rows = await env.DB.prepare(`SELECT p.* FROM posts p WHERE p.author_id=? AND p.status='archived' AND p.deleted_at IS NULL ORDER BY p.updated_at DESC LIMIT 100`).bind(user.id).all();
    return json({ success: true, data: await hydratePosts(env,url.origin,rows.results as Array<Record<string,unknown>>) });
  }

  return null;
}
