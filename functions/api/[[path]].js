export async function onRequest({ request }) {
  const url = new URL(request.url);
  url.protocol = "https:";
  url.hostname = "cenpaya-api.samuelsenviter589.workers.dev";
  url.port = "";
  return fetch(new Request(url, request));
}
