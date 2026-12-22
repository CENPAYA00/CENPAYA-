# CenPaya video processor

Separate Node.js + FFmpeg service used by the general API Worker for transcoding, HLS
generation, thumbnails, playback support, downloads, and retention cleanup.

## Build and run

Use this directory as the Docker build context:

```sh
docker build -t cenpaya-video-processor .
docker run --env-file .env -p 8080:8080 cenpaya-video-processor
```

The image installs FFmpeg, Node.js 22, and the AWS S3 SDK dependencies.

## Required environment

Copy `.env.example` to `.env` on the processor host and supply secrets using
the host's secret manager. Never commit real credentials.

- `VIDEO_PROCESSOR_TOKEN`: shared secret; must exactly match the general API Worker's
  `VIDEO_PROCESSOR_TOKEN`.
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`: Cloudflare R2 primary source, HLS and thumbnail storage. Use the existing `cenpaya-media` bucket and an R2 S3 API token scoped to that bucket.
- `TIGRIS_REGION`, `TIGRIS_ENDPOINT`, `TIGRIS_ACCESS_KEY_ID`, `TIGRIS_SECRET_ACCESS_KEY`, `TIGRIS_BUCKET_NAME`: Tigris backup storage only.
- `PORT`: optional HTTP listen port (defaults to 8080).

Credentials configured as Cloudflare Worker secrets are not inherited by this
separate container. Configure storage credentials as secrets on the processor
host. Never expose them to the browser or commit them to this repository.

## Connect the general API Worker

Set the Worker's `VIDEO_PROCESSOR_URL` to this service's HTTPS base URL and set
the same `VIDEO_PROCESSOR_TOKEN` on both services. Alternatively, use the
Worker's service binding where the processor is deployed in a compatible
Cloudflare environment.

Keep the processor behind HTTPS and restrict inbound access to the Worker
where the hosting platform supports it. Do not expose it without the shared
token.

## Storage and lifecycle

Cloudflare R2 is primary storage; Tigris receives checksum-verified backup copies of source video, HLS renditions, playlists and thumbnails. Playback and downloads use R2 first and fall back to Tigris when an object is missing from R2. The processor accepts chat and marketplace/freelance listing videos only, with a maximum duration of 180 seconds (3 minutes). Cleanup removes both copies. Processor deletion removes
the related source, HLS, and thumbnail objects from both configured stores.
Retention decisions remain in the general API Worker. This service does not settle
payments or release escrow.

Deploy this container and configure its secrets/URL before enabling the global
video feature. Committing code does not deploy the service or apply Supabase migrations.
