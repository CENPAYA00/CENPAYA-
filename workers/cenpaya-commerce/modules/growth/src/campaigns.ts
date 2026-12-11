import type { Env, User } from "../../../../shared/src/types.js";

type Context = { path: string; method: string; user: User | null };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
const fail = (error: string, status = 400) => json({ success: false, error }, status);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COUNTRY = /^[A-Z]{2}$/;

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") return null;
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 4096) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch { return null; }
}

/** Growth owns campaign controls and reporting. Charges/refunds remain in the Financial Worker. */
export async function handleBoostCampaignRoutes(
  request: Request, env: Env, context: Context,
): Promise<Response | null> {
  const { path, method, user } = context;
  const collection = path === "/api/v1/boosts/campaigns";
  const eventRoute = path === "/api/v1/boosts/events";
  const item = path.match(/^\/api\/v1\/boosts\/campaigns\/([0-9a-f-]{36})$/i);
  if (!collection && !eventRoute && !item) return null;
  if (!user) return fail("Unauthorized", 401);

  if (eventRoute && method === "POST") {
    const body = await readBody(request);
    const campaignId = typeof body?.campaign_id === "string" ? body.campaign_id : "";
    const eventType = typeof body?.event_type === "string" ? body.event_type : "";
    const surface = typeof body?.surface === "string" ? body.surface : "home_feed";
    if (!body || Object.keys(body).some(k => !["campaign_id", "event_type", "surface"].includes(k)) ||
        !UUID.test(campaignId) || !["impression", "click"].includes(eventType) ||
        !["home_feed", "marketplace", "search", "listing_detail"].includes(surface)) {
      return fail("Invalid campaign event");
    }
    try {
      const result = await env.DB.prepare(`
        INSERT INTO boost_campaign_events(campaign_id,user_id,event_type,surface)
        SELECT c.id,?, ?, ?
        FROM boost_campaigns c
        JOIN listings l ON l.id=c.listing_id
        WHERE c.id=? AND c.status='active' AND c.starts_at<=now() AND c.ends_at>now()
          AND c.owner_user_id<>?
          AND l.status='active' AND l.moderation_status='approved'
          AND l.removed_at IS NULL AND COALESCE(l.is_active,true)=true
        ON CONFLICT DO NOTHING
      `).bind(user.id, eventType, surface, campaignId, user.id).run();
      return json({ success: true, recorded: Number(result.meta.changes || 0) > 0 });
    } catch {
      return fail("Campaign event could not be recorded", 503);
    }
  }

  if (collection && method === "GET") {
    try {
      const rows = await env.DB.prepare(`
        SELECT c.id,c.listing_id,c.source,c.tier_code,c.amount,c.currency_code,
          c.starts_at,c.ends_at,c.status,c.target_country,c.target_city,c.target_category_id,
          l.title AS listing_title,
          COUNT(e.id) FILTER (WHERE e.event_type='impression') AS impressions,
          COUNT(e.id) FILTER (WHERE e.event_type='click') AS clicks,
          COUNT(e.id) FILTER (WHERE e.event_type='conversion') AS conversions
        FROM boost_campaigns c
        JOIN listings l ON l.id=c.listing_id
        LEFT JOIN boost_campaign_events e ON e.campaign_id=c.id
        WHERE c.owner_user_id=?
        GROUP BY c.id,l.title
        ORDER BY c.created_at DESC
        LIMIT 100
      `).bind(user.id).all<Record<string, unknown>>();
      return json({ success: true, data: rows.results });
    } catch {
      return fail("Campaigns unavailable", 503);
    }
  }

  if (item && method === "GET") {
    try {
      const row = await env.DB.prepare(`
        SELECT c.id,c.listing_id,c.source,c.tier_code,c.amount,c.currency_code,
          c.starts_at,c.ends_at,c.status,c.target_country,c.target_city,c.target_category_id,
          l.title AS listing_title,
          COUNT(e.id) FILTER (WHERE e.event_type='impression') AS impressions,
          COUNT(e.id) FILTER (WHERE e.event_type='click') AS clicks,
          COUNT(e.id) FILTER (WHERE e.event_type='conversion') AS conversions
        FROM boost_campaigns c JOIN listings l ON l.id=c.listing_id
        LEFT JOIN boost_campaign_events e ON e.campaign_id=c.id
        WHERE c.id=? AND c.owner_user_id=?
        GROUP BY c.id,l.title
      `).bind(item[1], user.id).first<Record<string, unknown>>();
      return row ? json({ success: true, data: row }) : fail("Campaign not found", 404);
    } catch {
      return fail("Campaign report unavailable", 503);
    }
  }

  if (item && method === "PATCH") {
    const body = await readBody(request);
    if (!body || Object.keys(body).some(k => !["status", "target_country", "target_city", "target_category_id"].includes(k))) {
      return fail("Invalid campaign update");
    }
    const status = body.status;
    const hasTarget = ["target_country", "target_city", "target_category_id"].some(k => Object.prototype.hasOwnProperty.call(body, k));
    if (status !== undefined && status !== "paused" && status !== "active") return fail("Invalid campaign status");
    const country = body.target_country === null || body.target_country === undefined ? null : String(body.target_country).trim().toUpperCase();
    const city = body.target_city === null || body.target_city === undefined ? null : String(body.target_city).trim().slice(0, 80);
    const category = body.target_category_id === null || body.target_category_id === undefined ? null : String(body.target_category_id);
    if (country !== null && !COUNTRY.test(country)) return fail("Invalid target country");
    if (city !== null && !city.length) return fail("Invalid target city");
    if (category !== null && !UUID.test(category)) return fail("Invalid target category");
    try {
      if (hasTarget && country) {
        const supported = await env.DB.prepare("SELECT 1 FROM supported_countries WHERE country_code=? AND status='active' LIMIT 1")
          .bind(country).first();
        if (!supported) return fail("Target country is not enabled", 409);
      }
      const updates = await env.DB.prepare(`
        UPDATE boost_campaigns SET
          status=CASE WHEN ?='paused' THEN 'paused' WHEN ?='active' AND status='paused' THEN 'active' ELSE status END,
          target_country=CASE WHEN ?='1' THEN ? ELSE target_country END,
          target_city=CASE WHEN ?='1' THEN ? ELSE target_city END,
          target_category_id=CASE WHEN ?='1' THEN ?::uuid ELSE target_category_id END,
          updated_at=now()
        WHERE id=? AND owner_user_id=? AND status IN ('active','paused') AND ends_at>now()
          AND (?::text IS NULL OR ? IN ('active','paused'))
      `).bind(
        status ?? null, status ?? null,
        Object.prototype.hasOwnProperty.call(body, "target_country"), country,
        Object.prototype.hasOwnProperty.call(body, "target_city"), city,
        Object.prototype.hasOwnProperty.call(body, "target_category_id"), category,
        item[1], user.id, status ?? null, status ?? null,
      ).run();
      if (!updates.meta.changes) return fail("Campaign not found, expired, or not editable", 404);
      return json({ success: true, updated: true });
    } catch {
      return fail("Campaign update failed", 503);
    }
  }

  return fail("Method not allowed", 405);
}
