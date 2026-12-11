interface Env { FINANCIAL: Fetcher; ADMIN: Fetcher; ESCROW: Fetcher; }
function isEscrowAdminPath(path: string): boolean {
  return path === "/api/v1/admin/escrows" ||
    /^\/api\/v1\/admin\/escrows\/[0-9a-f-]{36}\/action$/i.test(path) ||
    /^\/api\/v1\/admin\/orders\/[0-9a-f-]{36}\/verify-delivery$/i.test(path);
}
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (isEscrowAdminPath(path)) return env.ESCROW.fetch(request);
    if (path === "/api/v1/admin/moderation/flags" || path.startsWith("/api/v1/admin/moderation/flags/")) return env.ADMIN.fetch(request);
    return path.startsWith("/api/v1/admin/") ? env.FINANCIAL.fetch(request) : env.ADMIN.fetch(request);
  },
};
