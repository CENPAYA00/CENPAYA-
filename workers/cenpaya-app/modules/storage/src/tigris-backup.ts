import type { Env } from "../../../../shared/src/types.js";

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
}
async function digest(value: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
}
async function hmac(key: string | ArrayBuffer | Uint8Array, value: string): Promise<Uint8Array> {
  const rawKey = typeof key === "string" ? new TextEncoder().encode(key) : key instanceof Uint8Array ? key : new Uint8Array(key);
  const cryptoKey = await crypto.subtle.importKey("raw", rawKey, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(value)));
}
function encodedPath(value: string): string {
  return value.split("/").map(segment => encodeURIComponent(segment).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase())).join("/");
}
function configured(env: Env): boolean {
  return !!(env.TIGRIS_ENDPOINT && env.TIGRIS_BUCKET_NAME && env.TIGRIS_ACCESS_KEY_ID && env.TIGRIS_SECRET_ACCESS_KEY);
}
async function signedRequest(env: Env, method: "PUT" | "GET" | "DELETE", key: string, body?: ReadableStream<Uint8Array> | null, contentType?: string): Promise<Response | null> {
  if (!configured(env)) return null;
  const endpoint = new URL(env.TIGRIS_ENDPOINT!);
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password) throw new Error("Invalid Tigris endpoint");
  const region = env.TIGRIS_REGION || "auto";
  const path = (endpoint.pathname.replace(/\/$/, "") || "") + "/" + encodedPath(env.TIGRIS_BUCKET_NAME!) + "/" + encodedPath(key);
  const url = new URL(endpoint.origin + path);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const payloadHash = "UNSIGNED-PAYLOAD";
  const headers: Record<string, string> = { host: url.host, "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate };
  if (contentType) headers["content-type"] = contentType;
  const signedNames = Object.keys(headers).sort();
  const canonicalHeaders = signedNames.map(name => name + ":" + headers[name].trim() + "\n").join("");
  const signedHeaders = signedNames.join(";");
  const canonicalRequest = [method, url.pathname, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = date + "/" + region + "/s3/aws4_request";
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, await digest(canonicalRequest)].join("\n");
  const kDate = await hmac("AWS4" + env.TIGRIS_SECRET_ACCESS_KEY!, date);
  const kRegion = await hmac(kDate, region);
  const kService = await hmac(kRegion, "s3");
  const kSigning = await hmac(kService, "aws4_request");
  const signature = hex(await hmac(kSigning, stringToSign));
  const authorization = "AWS4-HMAC-SHA256 Credential=" + env.TIGRIS_ACCESS_KEY_ID + "/" + scope + ", SignedHeaders=" + signedHeaders + ", Signature=" + signature;
  const outgoingHeaders = { ...headers, Authorization: authorization };
  delete outgoingHeaders.host;
  return fetch(url.toString(), { method, headers: outgoingHeaders, body: method === "PUT" ? body : undefined });
}

export async function backupMediaToTigris(env: Env, key: string, body: ReadableStream<Uint8Array>, contentType: string): Promise<void> {
  if (!configured(env)) return;
  const response = await signedRequest(env, "PUT", key, body, contentType);
  if (!response?.ok) throw new Error("Tigris media backup failed: " + (response?.status ?? "not_configured"));
}
export async function readMediaBackup(env: Env, key: string): Promise<Response | null> {
  if (!configured(env)) return null;
  const response = await signedRequest(env, "GET", key);
  return response?.ok ? response : null;
}
export async function deleteMediaBackups(env: Env, keys: string[]): Promise<void> {
  if (!configured(env)) return;
  for (const key of [...new Set(keys)].filter(Boolean)) {
    const response = await signedRequest(env, "DELETE", key);
    if (response && !response.ok && response.status !== 404) throw new Error("Tigris media backup deletion failed: " + response.status);
  }
}
