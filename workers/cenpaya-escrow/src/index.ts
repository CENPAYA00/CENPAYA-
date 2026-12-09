interface Env { FINANCIAL: Fetcher; }
export default { async fetch(request:Request,env:Env):Promise<Response>{ return env.FINANCIAL.fetch(request); } };
