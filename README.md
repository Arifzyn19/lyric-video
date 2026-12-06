# Lyric Code Video Generator — Prompt Kit (Claude Code)

Web tool sederhana satu halaman: user isi judul lagu (atau link YouTube), tool mencari lirik otomatis dari banyak sumber, mengubah lirik jadi kode yang diketik di layar VS Code, lalu merender video vertikal 9:16 dengan audio. Bukan editor, tanpa timeline.

## Isi kit
- `starter/` — proyek Remotion yang sudah jadi (video "dumes.ts"), jadi titik awal Fase 1. Berisi `src/script.ts` (timing, kode, tokenizer) dan `src/DumesVideo.tsx` (visual + kamera 3D).
- `prompts/00-master.md` — konteks, stack, aturan global. Tempel ini PERTAMA di setiap sesi Claude Code.
- `prompts/01` sampai `08` — satu prompt per fase. Jalankan berurutan, satu fase per sesi.

## Cara pakai
1. Buat repo baru, salin `starter/` ke dalam folder `packages/video`.
2. Buka Claude Code di root repo. Tempel `00-master.md`, lalu tempel prompt fase yang sedang dikerjakan.
3. Selesaikan fase hanya jika semua "Kriteria selesai" terpenuhi. Commit per fase.

## Peta fase
1. Config-driven composition (ubah video jadi satu objek konfigurasi)
2. Lyric resolver (banyak sumber, paralel, skor Otomatis)
3. Media service (yt-dlp + upload sendiri + potong audio)
4. Lirik menjadi kode (LLM, validasi ketat)
5. Timeline builder (sinkron ketikan dengan timestamp lirik)
6. Render service (antrian, progress, mux audio)
7. Web UI Nuxt 4 satu halaman, 3 langkah
8. Hardening dan deploy (Docker, rate limit, catatan legal)

Arsitektur: Nuxt 4 untuk UI + proxy tipis Nitro, `apps/api` (Bun + Hono) untuk pekerjaan berat (lirik, yt-dlp, render). Render sengaja tidak dijalankan di dalam Nuxt/Nitro karena memakan CPU lama dan butuh worker terpisah.

## Catatan penting
- Remotion gratis untuk pemakaian pribadi; perusahaan for-profit lebih dari 3 orang butuh lisensi. Cek sebelum dikomersialkan.
- Render berat. Di mesin 1 core, 54 detik video butuh sekitar 25 menit. Target server: minimal 4 core.
- Unduh audio YouTube melanggar ToS mereka dan lirik berhak cipta. Selalu sediakan jalur upload audio sendiri.

## Status implementasi (Fase 1–8)
- `starter/` — Fase 1 (config-driven composition) selesai.
- `apps/api/` — Fase 2–6 + hardening: resolver lirik, media (yt-dlp/ffmpeg), codegen (LLM+fallback), timeline builder, render service (antrian/SSE), rate limit/health/logger. Verify: `cd apps/api && bun run verify`.
- `apps/web/` — Fase 7 (Nuxt 4, proxy Nitro, 3 langkah).
- Deploy: `docker compose up --build` (lihat `docs/DEPLOY.md`, `docs/LEGAL.md`).
- Catatan jujur: banyak bagian belum diuji end-to-end (butuh Docker/Chromium/ffmpeg/yt-dlp/LLM key di server target). Lihat `docs/decisions.md`.
