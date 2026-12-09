interface Env { FINANCIAL: Fetcher; ADMIN: Fetcher; }
export default { async fetch(request:Request,env:Env):Promise<Response>{const p=new URL(request.url).pathname;return p.startsWith("/api/v1/admin/")?env.FINANCIAL.fetch(request):env.ADMIN.fetch(request);} };
