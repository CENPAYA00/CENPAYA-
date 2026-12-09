interface Env { API_CORE: Fetcher; }
export default { async fetch(request:Request,env:Env):Promise<Response>{ return env.API_CORE.fetch(request); } };
