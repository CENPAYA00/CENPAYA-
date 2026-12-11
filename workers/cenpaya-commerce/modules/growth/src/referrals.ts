import type { Env, User } from "./types.js";

type RouteContext = { path: string; method: string; user: User | null };

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
const fail = (error: string, status = 400) => json({ success: false, error }, status);

/** Read-only referral dashboard. Reward creation, release and payout remain owned by existing DB workflows. */
export async function handleReferralRoutes(env: Env, context: RouteContext): Promise<Response | null> {
  const { path, method, user } = context;
  if (!["/api/v1/referrals", "/api/v1/me/referrals"].includes(path)) return null;
  if (method !== "GET") return fail("Method not allowed", 405);
  if (!user) return fail("Unauthorized", 401);

  const [profile, summary, referrals, wallet] = await Promise.all([
    env.DB.prepare("SELECT referral_code FROM users WHERE id=? AND deleted_at IS NULL").bind(user.id).first<{ referral_code: string }>(),
    env.DB.prepare(`SELECT COUNT(*) AS direct_referrals_count,
      COUNT(*) FILTER (WHERE status='unlocked') AS subscribed_referrals_count,
      COALESCE(SUM(points),0) AS total_points
      FROM referrals WHERE referrer_id=?`).bind(user.id).first<{
        direct_referrals_count: number; subscribed_referrals_count: number; total_points: number;
      }>(),
    env.DB.prepare(`SELECT r.id,r.referred_id,u.username AS referred_username,
      r.points,r.status,r.created_at
      FROM referrals r LEFT JOIN users u ON u.id=r.referred_id
      WHERE r.referrer_id=? ORDER BY r.created_at DESC LIMIT 100`).bind(user.id).all<{
        id: string; referred_id: string; referred_username: string | null;
        points: number; status: string; created_at: string;
      }>(),
    env.DB.prepare("SELECT referral_earnings_available FROM wallets WHERE user_id=?").bind(user.id).first<{ referral_earnings_available: number }>(),
  ]);

  if (!profile?.referral_code) return fail("Referral code is not available for this account", 409);
  return json({
    success: true,
    data: {
      referral_code: profile.referral_code,
      direct_referrals_count: Number(summary?.direct_referrals_count || 0),
      subscribed_referrals_count: Number(summary?.subscribed_referrals_count || 0),
      total_points: Number(summary?.total_points || 0),
      available_earnings: Number(wallet?.referral_earnings_available || 0),
      referrals: referrals.results || [],
    },
  });
}
