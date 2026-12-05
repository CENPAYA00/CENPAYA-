// Local chat media storage with the 60-day eviction rule (WhatsApp style).
// Files live in the browser's Cache Storage. Message text, details and the cloud key stay in Supabase,
// so an evicted item can be fetched again on demand with a fresh signed link.

export const MEDIA_MAX_AGE_DAYS = 60;
const CACHE_NAME = "cenpaya-chat-media-v1";
const INDEX_KEY = "cenpaya-chat-media-index";
const LAST_SWEEP_KEY = "cenpaya-chat-media-last-sweep";
const DAY_MS = 86_400_000;

/** Disappearing-message choices, in seconds. null = off. Must match the database. */
export const DISAPPEARING_OPTIONS: Array<{ label: string; seconds: number | null }> = [
  { label: "Off", seconds: null },
  { label: "24 hours", seconds: 86_400 },
  { label: "7 days", seconds: 604_800 },
  { label: "21 days", seconds: 1_814_400 },
  { label: "40 days", seconds: 3_456_000 },
  { label: "90 days", seconds: 7_776_000 },
];

type Index = Record<string, number>; // r2 object key -> time downloaded (ms)

function readIndex(): Index {
  try { return JSON.parse(localStorage.getItem(INDEX_KEY) || "{}") as Index; } catch { return {}; }
}
function writeIndex(i: Index): void {
  try { localStorage.setItem(INDEX_KEY, JSON.stringify(i)); } catch { /* storage unavailable */ }
}
const requestFor = (key: string) => new Request(`https://local-media.invalid/${encodeURIComponent(key)}`);

export type LocalMediaState = "local" | "expired";

/** "local" = on this device; "expired" = show the blurred placeholder with a download button. */
export function localMediaState(key: string, now = Date.now()): LocalMediaState {
  const at = readIndex()[key];
  return at && now - at < MEDIA_MAX_AGE_DAYS * DAY_MS ? "local" : "expired";
}

/** Returns a blob URL for a file stored on this device, or null when it must be downloaded again. */
export async function getLocalMediaUrl(key: string): Promise<string | null> {
  if (localMediaState(key) !== "local" || typeof caches === "undefined") return null;
  const hit = await (await caches.open(CACHE_NAME)).match(requestFor(key));
  return hit ? URL.createObjectURL(await hit.blob()) : null;
}

/** Download again from the cloud. getSignedUrl must return a fresh short-lived link for the object key. */
export async function downloadMedia(key: string, getSignedUrl: (key: string) => Promise<string>): Promise<string> {
  const res = await fetch(await getSignedUrl(key));
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  const copy = res.clone();
  if (typeof caches !== "undefined") {
    await (await caches.open(CACHE_NAME)).put(requestFor(key), copy);
    const idx = readIndex(); idx[key] = Date.now(); writeIndex(idx);
  }
  return URL.createObjectURL(await res.blob());
}

/** Deletes files older than 60 days from this device. Safe to call on every app start: runs once a day. */
export async function evictOldMedia(force = false, now = Date.now()): Promise<number> {
  try {
    const last = Number(localStorage.getItem(LAST_SWEEP_KEY) || 0);
    if (!force && now - last < DAY_MS) return 0;
    localStorage.setItem(LAST_SWEEP_KEY, String(now));
  } catch { /* continue */ }
  if (typeof caches === "undefined") return 0;
  const idx = readIndex(); const cache = await caches.open(CACHE_NAME); let removed = 0;
  for (const [key, at] of Object.entries(idx)) {
    if (now - at >= MEDIA_MAX_AGE_DAYS * DAY_MS) { await cache.delete(requestFor(key)); delete idx[key]; removed++; }
  }
  writeIndex(idx);
  return removed;
}
