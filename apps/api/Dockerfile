# API + worker (Remotion render). Chromium, ffmpeg, yt-dlp, font lokal, non-root.
FROM oven/bun:1.1.38-debian

RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium ffmpeg ca-certificates python3 curl \
    && rm -rf /var/lib/apt/lists/*

# yt-dlp (diperbarui berkala; lihat docs/DEPLOY.md)
RUN curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp \
    && chmod a+rx /usr/local/bin/yt-dlp

ENV CHROMIUM_PATH=/usr/bin/chromium \
    REMOTION_GL=swiftshader \
    NODE_ENV=production

WORKDIR /app
COPY apps/api/package.json ./apps/api/package.json
COPY apps/api/bun.lockb ./apps/api/bun.lockb* 2>/dev/null || true
RUN cd apps/api && bun install --production

COPY apps/api ./apps/api
COPY starter ./packages/video

# folder kerja + persist (volume)
RUN mkdir -p /data/media /data/work /data/store /data/bundle \
    && chown -R bun:bun /data /app
USER bun

ENV MEDIA_ROOT=/data/media WORK_DIR=/data/work STORE_DIR=/data/store BUNDLE_DIR=/data/bundle \
    VIDEO_ROOT=/app/packages/video API_PORT=3001

EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD bun -e "await fetch('http://localhost:3001/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["bun", "run", "apps/api/src/server.ts"]