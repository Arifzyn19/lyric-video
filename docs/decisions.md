# Keputusan

## Fase 1 — Config-driven composition
- Composition menerima satu objek `VideoConfig` via props; `calculateMetadata` menurunkan durasi/fps/dimensi dan memvalidasi.
- `theme.syntax.operator` ditambahkan (8th) agar `=`/`!` tetap cyan seperti versi lama; palet 7 warna + operator.
- Script dev (`verify`, `still`) memakai Bun dan ditempatkan di `scripts/` (di-exclude dari tsc, tidak di-lint) karena target server memakai Bun; typecheck inti via `tsc`.
- Verifikasi still identik belum dijalankan: Remotion butuh Chromium (tidak tersedia di Android). Harus dijalankan di server Linux.

## Fase 2 — Lyric resolver
- Resolver dibuat sebagai paket mandiri di `apps/api` (Bun + Hono), sesuai arsitektur target; bukan di dalam `starter/` (itu proyek Remotion).
- Inti resolver (types, parse, score, cache) sengaja tanpa dependensi eksternal agar bisa diuji tanpa jaringan.
- Adapter nonaktif/dim-atikan lewat flag; satu adapter gagal tidak membatalkan yang lain (timeout per sumber ~5s).
- Fixture uji memakai lirik palsu buatan sendiri (bukan berhak cipta).

## Fase 3 — Media service
- Inti media (validasi URL, rentang, deteksi blokir, cleanup, validasi upload) murni & diuji; wrapper yt-dlp/ffmpeg/upload jadi tipis.
- yt-dlp/ffmpeg dipanggil argumen terpisah (tanpa shell), timeout, dukungan cookies/proxy via env `YTDLP_COOKIES`/`YTDLP_PROXY`.
- Deteksi blokir (bot/403/private) -> `MediaError.needsUpload` agar UI menawarkan jalur upload.
- Output potongan MP3 48kHz stereo 192k (aman Remotion); fade-in 0.05s, fade-out 1.5s.
- Penyimpanan per job di `MEDIA_ROOT` (default `./.media`) dengan TTL 1 jam + `sweep`.
- Belum diuji end-to-end (butuh yt-dlp/ffmpeg/jaringan di server target).

## Fase 4 — Lirik -> kode (LLM)
- Inti codegen (validasi kurung/panjang/jumlah, sintaks dasar, filter berbahaya, fallback deterministik, cache) murni & diuji; provider LLM tipis (OpenAI-compatible via fetch).
- Validator menolak: eval/Function, fetch/import/require, child_process/subprocess, document.cookie/process.env, kurung tak seimbang, karakter kontrol, >1 popup, jumlah baris != lirik.
- Mode tanpa LLM / provider gagal -> fallback deterministik (masing-masing lirik jadi `lagu.nyanyi("...")`), video tetap layak.
- Cache berdasarkan hash lirik + bahasa. Suhu LLM 0.3, maks 2 percobaan + repair.
- `GenOptions.fnName` diturunkan dari judul (identifier aman).
- Belum diuji dengan LLM nyata (butuh API key di server target).

## Fase 5 — Timeline builder
- `src/timeline/build.ts` murni & deterministik: lirik bertimestamp + kode -> `VideoConfig` tervalidasi (memakai `validateConfig` & default visual dari starter agar skema identik).
- `clipRange` menjaga klip min/max; `typingKeys` menghitung cps dari panjang/durasi dengan batas [8,42], selaraskan timing per kata bila ada, jamin keyframe monotonik & tiap baris selesai sebelum baris berikut.
- Popup maks 1, hanya bila durasi baris >= ambang (2.2s); timing outro (terminal/cmd/error/pullback/fade) relatif terhadap akhir klip; `whoosh = clipDur+2.1`.
- Kasus tepi ditangani: baris pendek, jeda instrumental (lead/gap), baris tumpang tindih, klip hampir nol (minClip).
- Catatan: bila avail < panjang/cpsMax, baris diketik pada cpsMax dan bisa sedikit melewati batas atas — pada fixture normal cps tetap dalam batas (terbukti tes).
- Belum dicek render still (butuh Chromium di server target).

## Fase 6 — Render service
- `src/render/rules.ts` murni: preset (fast 540x960@30 / full 1080x1920@60), `checkLimits` (durasi/dimensi), `progressOf`+ETA, mesin status `canTransition`, `queuePosition`, `isExpired` retensi, `effectiveConcurrency` cap ke core.
- `src/render/store.ts` persist 1 file JSON per job -> tahan restart; job queued dilanjutkan saat init.
- `src/render/worker.ts` bundel Remotion sekali (`@remotion/bundler`), antrian, spawn proses anak `scripts/render-job.ts` (crash tidak menjatuhkan API), retry 1x untuk gagal sementara, cancel (SIGKILL + bersih file), sweep retensi, concurrency = min(maxConcurrency, core).
- `scripts/render-job.ts` renderMedia H.264 CRF 18, GL swiftshader (stabil tanpa GPU), tulis progress.json.
- `src/render/routes.ts` Hono: POST /render (202 + posisi antrian), GET /render/:id, POST /render/:id/cancel, GET /render/:id/events (SSE), GET /render.
- Catatan audio: `config.audio.src` harus dapat diakses renderer (sajikan via static/public atau path absolut) — belum diuji.
- Belum diuji end-to-end (butuh Chromium+ffmpeg+Remotion runtime di server target); preset cepat vs penuh belum diukur nyata.

## Fase 7 — Web UI (Nuxt 4)
- `apps/web` Nuxt 4, TS strict, `runtimeConfig.apiBase` server-only (tidak terekspos).
- Proxy Nitro `server/api/proxy/[...path].ts`: allowlist rute, teruskan status/error apa adanya, stream SSE & file besar tanpa buffer (`x-accel-buffering: no`).
- State alur satu composable `useFlow` (langkah, pencarian, kandidat, rentang, kode, gaya, job) + SSE `EventSource` lewat proxy.
- i18n inline (`messages.ts` + `useI18n`), tema preset (`themes.ts`) -> pratinjau CSS var berubah saat warna/gaya diubah. Ikon Lucide via `components/Icon.vue`.
- `app.vue` satu halaman 3 langkah (Isi/Gaya/Generate), mobile-first, tanpa router.
- `nuxt typecheck` lulus.
- Catatan: `buildConfig` di useFlow masih stub — VideoConfig final harus dibangun server-side oleh timeline builder (Fase 5) sebelum render; integrasi penuh di Fase 8.
- Belum diuji: build produksi `.output` (server Node), alur penuh di ponsel, SSE melewati proxy, error yt-dlp -> tawaran upload (butuh runtime).

## Fase 8 — Hardening & deploy
- `src/hardening/`: `ratelimit` (fixed-window, waktu disuntik), `env` (default aman + clamp), `headers` (security + CORS allowlist), `logger` (JSON, redaksi lirik/audio/query), `health` (+ deteksi versi yt-dlp usang).
- `src/server.ts` bootstrap: header keamanan + CORS ketat, rate limit per IP (search/job), health, gabung resolver/media/render.
- Docker: `apps/api/Dockerfile` (chromium+ffmpeg+yt-dlp, non-root, healthcheck), `apps/web/Dockerfile` (output Node), `docker-compose.yml`, `.dockerignore`, `.env.example`.
- Docs: `docs/DEPLOY.md`, `docs/LEGAL.md`; README status Fase 1–8.
- `verify-hardening` 16/16 lulus; `tsc` lulus.
- Belum diuji: `docker compose up` penuh, health hijau dari container, rate limit uji beban, yt-dlp per versi (butuh Docker/runtime).