export const MAX_LISTING_VIDEO_DURATION_SECONDS = 20 * 60;

export function getVideoDurationSeconds(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const objectUrl = URL.createObjectURL(file);
    const cleanup = () => {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(objectUrl);
    };
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const duration = Number(video.duration);
      cleanup();
      if (!Number.isFinite(duration) || duration <= 0) reject(new Error('Could not read this video duration.'));
      else resolve(duration);
    };
    video.onerror = () => {
      cleanup();
      reject(new Error('This video could not be read. Choose a supported video file.'));
    };
    video.src = objectUrl;
  });
}

export async function validateListingVideo(file: File): Promise<void> {
  if (!file.type.startsWith('video/')) throw new Error('Choose a supported video file.');
  if (file.size < 1 || file.size > 500 * 1024 * 1024) throw new Error('Each listing video must be no larger than 500 MB.');
  const duration = await getVideoDurationSeconds(file);
  if (duration > MAX_LISTING_VIDEO_DURATION_SECONDS) throw new Error('Listing videos must be 20 minutes or shorter.');
}
