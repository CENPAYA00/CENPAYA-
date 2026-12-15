import { getCenPayaGatewayUrl, getSupabaseAccessToken } from './supabaseApi';

/** Compress an image file to JPEG under the given max dimension. */
export async function compressChatImage(
  file: File,
  max = 1280,
  quality = 0.82,
): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error('compress failed'))), 'image/jpeg', quality),
  );
}

/** Upload a blob to the CenPaya gateway chat media endpoint. */
export async function uploadChatMedia(
  blob: Blob,
  folder: string,
  ext: string,
): Promise<string> {
  const form = new FormData();
  form.append('file', blob, `${crypto.randomUUID()}.${ext}`);
  form.append('folder', folder);
  const token = getSupabaseAccessToken();
  const response = await fetch(getCenPayaGatewayUrl('/api/chat/media'), {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.url) {
    throw new Error(result.error || 'Media upload failed');
  }
  return result.url as string;
}

/** Human-readable day label for chat separators. */
export function dayLabel(iso: string): string {
  const d = new Date(iso);
  const t = new Date();
  const y = new Date();
  y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
