// Retired legacy D1 utility Worker.
// Fail closed even if an old Cloudflare deployment still points at this entrypoint.
export default {
  async fetch() {
    return new Response(JSON.stringify({
      error: 'This legacy API has been retired. CenPaya uses Supabase as its only database.',
      code: 'LEGACY_API_RETIRED',
    }), {
      status: 410,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  },
};
