import type { SupabaseClient } from "@supabase/supabase-js";

const json = (body: unknown, status = 200, headers?: Headers) => {
  const output = new Headers(headers);
  output.set("Content-Type", "application/json; charset=utf-8");
  output.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(body), { status, headers: output });
};
const fail = (error: string, status = 400, headers?: Headers) => json({ success: false, error }, status, headers);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COUNTRY = /^[A-Z]{2}$/;
type CampaignRow = Record<string, any>;
function campaignView(row: CampaignRow) {
  const events = Array.isArray(row.events) ? row.events : [];
  const listing = Array.isArray(row.listing) ? row.listing[0] : row.listing;
  return {
    id: row.id, listing_id: row.listing_id, source: row.source, tier_code: row.tier_code,
    amount: row.amount, currency_code: row.currency_code, starts_at: row.starts_at,
    ends_at: row.ends_at, status: row.status, target_country: row.target_country,
    target_city: row.target_city, target_category_id: row.target_category_id,
    listing_title: listing?.title ?? null,
    impressions: events.filter((event: CampaignRow) => event.event_type === "impression").length,
    clicks: events.filter((event: CampaignRow) => event.event_type === "click").length,
    conversions: events.filter((event: CampaignRow) => event.event_type === "conversion").length,
  };
}
const CAMPAIGN_SELECT = "id,listing_id,source,tier_code,amount,currency_code,starts_at,ends_at,status,target_country,target_city,target_category_id,listing:listings(title),events:boost_campaign_events(event_type)";
async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") return null;
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 4096) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch { return null; }
}

/** Boost campaign management and event reporting are part of the Financial Worker domain. */
export async function handleBoostCampaignApi(
  request: Request, userId: string, db: SupabaseClient, headers: Headers,
): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "") || "/";
  const method = request.method.toUpperCase();
  const collection = path === "/api/v1/boosts/campaigns";
  const eventRoute = path === "/api/v1/boosts/events";
  const item = path.match(/^\/api\/v1\/boosts\/campaigns\/([0-9a-f-]{36})$/i);
  if (!collection && !eventRoute && !item) return null;

  if (eventRoute && method === "POST") {
    const body = await readBody(request);
    const campaignId = typeof body?.campaign_id === "string" ? body.campaign_id : "";
    const eventType = typeof body?.event_type === "string" ? body.event_type : "";
    const surface = typeof body?.surface === "string" ? body.surface : "home_feed";
    if (!body || Object.keys(body).some(k => !["campaign_id", "event_type", "surface"].includes(k)) ||
        !UUID.test(campaignId) || !["impression", "click"].includes(eventType) ||
        !["home_feed", "marketplace", "search", "listing_detail"].includes(surface)) return fail("Invalid campaign event", 400, headers);
    const now = new Date().toISOString();
    const { data: campaign, error: campaignError } = await db.from("boost_campaigns")
      .select("id,owner_user_id,status,starts_at,ends_at,listing:listings!inner(status,moderation_status,removed_at,is_active)")
      .eq("id", campaignId).eq("status", "active").lte("starts_at", now).gt("ends_at", now)
      .neq("owner_user_id", userId).maybeSingle();
    const listing = Array.isArray(campaign?.listing) ? campaign?.listing[0] : campaign?.listing;
    if (campaignError) return fail("Campaign event could not be recorded", 503, headers);
    if (!campaign || !listing || listing.status !== "active" || listing.moderation_status !== "approved" ||
        listing.removed_at !== null || listing.is_active === false) return json({ success: true, recorded: false }, 200, headers);
    const { error } = await db.from("boost_campaign_events").insert({
      campaign_id: campaignId, user_id: userId, event_type: eventType, surface,
    });
    if (error && error.code !== "23505") return fail("Campaign event could not be recorded", 503, headers);
    return json({ success: true, recorded: !error }, 200, headers);
  }

  if (collection && method === "GET") {
    const { data, error } = await db.from("boost_campaigns").select(CAMPAIGN_SELECT)
      .eq("owner_user_id", userId).order("created_at", { ascending: false }).limit(100);
    if (error) return fail("Campaigns unavailable", 503, headers);
    return json({ success: true, data: (data || []).map(campaignView) }, 200, headers);
  }

  if (item && method === "GET") {
    const { data, error } = await db.from("boost_campaigns").select(CAMPAIGN_SELECT)
      .eq("id", item[1]).eq("owner_user_id", userId).maybeSingle();
    if (error) return fail("Campaign report unavailable", 503, headers);
    return data ? json({ success: true, data: campaignView(data) }, 200, headers) : fail("Campaign not found", 404, headers);
  }

  if (item && method === "PATCH") {
    const body = await readBody(request);
    const allowed = ["status", "target_country", "target_city", "target_category_id"];
    if (!body || Object.keys(body).some(key => !allowed.includes(key))) return fail("Invalid campaign update", 400, headers);
    if (body.status !== undefined && body.status !== "paused" && body.status !== "active") return fail("Invalid campaign status", 400, headers);
    const country = body.target_country === null || body.target_country === undefined ? null : String(body.target_country).trim().toUpperCase();
    const city = body.target_city === null || body.target_city === undefined ? null : String(body.target_city).trim().slice(0, 80);
    const category = body.target_category_id === null || body.target_category_id === undefined ? null : String(body.target_category_id);
    if (country !== null && !COUNTRY.test(country)) return fail("Invalid target country", 400, headers);
    if (city !== null && !city.length) return fail("Invalid target city", 400, headers);
    if (category !== null && !UUID.test(category)) return fail("Invalid target category", 400, headers);
    if (Object.prototype.hasOwnProperty.call(body, "target_country") && country) {
      const { data: supported, error } = await db.from("supported_countries").select("country_iso")
        .eq("country_iso", country).eq("is_active", true).maybeSingle();
      if (error) return fail("Country availability could not be checked", 503, headers);
      if (!supported) return fail("Target country is not enabled", 409, headers);
    }
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.status !== undefined) patch.status = body.status;
    if (Object.prototype.hasOwnProperty.call(body, "target_country")) patch.target_country = country;
    if (Object.prototype.hasOwnProperty.call(body, "target_city")) patch.target_city = city;
    if (Object.prototype.hasOwnProperty.call(body, "target_category_id")) patch.target_category_id = category;
    const { data, error } = await db.from("boost_campaigns").update(patch)
      .eq("id", item[1]).eq("owner_user_id", userId).in("status", ["active", "paused"])
      .gt("ends_at", new Date().toISOString()).select("id").maybeSingle();
    if (error) return fail("Campaign update failed", 503, headers);
    return data ? json({ success: true, updated: true }, 200, headers) : fail("Campaign not found, expired, or not editable", 404, headers);
  }
  return fail("Method not allowed", 405, headers);
}
