import type { Env } from "../../../../shared/src/types.js";
import { auth } from "../../../../shared/src/auth.js";
import { withDb } from "../../../../shared/src/worker-context.js";
import { handleSocialRoutes } from "../../../../cenpaya-social/src/social.js";

/**
 * Dedicated Feed Engine entry point. Feed ranking, visibility checks,
 * engagement events and interest signals remain in the established handler
 * so the extracted service keeps the existing database semantics.
 */
export default {
  async fetch(request: Request, raw: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";
    const isFeedRoute = path === "/api/feed" || path === "/api/feed/events" ||
      path === "/api/me/feed-interests" || path === "/api/feed/sponsored";
    if (!isFeedRoute) {
      return new Response(JSON.stringify({ success: false, error: "not_found" }), {
        status: 404, headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
    const env = withDb(raw);
    const method = request.method.toUpperCase();
    const user = await auth(request, env);
    if (path === "/api/feed/sponsored" && method === "GET") {
      const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 3), 1), 5);
      try {
        const rows = await env.DB.prepare(`
          SELECT c.id AS campaign_id,l.id,l.title,l.description,l.price,l.currency_code,
            l.images,l.images_json,l.location_country,l.location_city,l.category_id,l.category,
            l.boost_tier,c.ends_at AS boosted_until,u.username,u.display_name,u.avatar_url
          FROM boost_campaigns c
          JOIN listings l ON l.id=c.listing_id
          JOIN users u ON u.id=c.owner_user_id
          WHERE c.status='active' AND c.starts_at<=now() AND c.ends_at>now()
            AND l.status='active' AND l.moderation_status='approved'
            AND l.removed_at IS NULL AND COALESCE(l.is_active,true)=true
            AND (?::uuid IS NULL OR c.owner_user_id<>?::uuid)
            AND (c.target_country IS NULL OR c.target_country=(SELECT country_iso FROM users WHERE id=?))
            AND (c.target_city IS NULL OR lower(c.target_city)=lower((SELECT location_city FROM users WHERE id=?)))
            AND (c.target_category_id IS NULL OR c.target_category_id=l.category_id)
          ORDER BY
            COALESCE((SELECT COUNT(*) FROM boost_campaign_events e WHERE e.campaign_id=c.id AND e.event_type='impression'),0) ASC,
            c.starts_at DESC
          LIMIT ?
        `).bind(user?.id ?? null,user?.id ?? null,user?.id ?? null,user?.id ?? null,limit)
          .all<Record<string, unknown>>();
        return new Response(JSON.stringify({success:true,data:rows.results.map(row=>({...row,is_sponsored:true,sponsored_label:"Sponsored"}))}), {
          status:200,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}
        });
      } catch (error) {
        console.error("feed_sponsored_listings_unavailable", error instanceof Error ? error.message : "unknown");
        return new Response(JSON.stringify({success:false,error:"sponsored_feed_unavailable"}), {
          status:503,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}
        });
      }
    }
    const response = await handleSocialRoutes(request, env, { url, path, method, user });
    return response ?? new Response(JSON.stringify({ success: false, error: "not_found" }), {
      status: 404, headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  },
};
