# MASTER PROMPT — Lyric Code Video Generator

## Konteks
Kita membangun web tool satu halaman yang menghasilkan video lirik bergaya "lirik jadi kode": editor VS Code gelap, kode TypeScript diketik mengikuti timestamp lirik, kamera 3D miring mengikuti kursor dengan cursor bloom hangat, popup IntelliSense, dan adegan penutup terminal yang menampilkan error dari baris lirik terakhir. Output: MP4 vertikal 1080x1920, 60fps, dengan audio lagu yang dipotong.

Proyek awal sudah ada di `packages/video` (Remotion 4.0.548): satu composition bernama "Dumes" dengan data hardcode di `src/script.ts`. Tugas kita membuatnya digerakkan penuh oleh konfigurasi dari luar.

Pengguna akhir: orang awam. Mereka hanya mengisi judul/artis atau link YouTube, memilih gaya, lalu menekan Generate dan mengunduh hasilnya. Tidak ada preview live berat, tidak ada tampilan studio/timeline.

## Stack
- Monorepo dengan workspace: `packages/video` (Remotion), `apps/api` (Bun + Hono, memegang resolver lirik, yt-dlp, antrian, dan render), `apps/web` (Nuxt 4 + Vue 3, UI satu halaman).
- Bahasa: TypeScript strict di semua paket.
- Ikon: gunakan Lucide (paket Vue untuk Nuxt: lucide-vue-next atau modul Nuxt Lucide). Jangan pakai pustaka ikon lain.
- Web: Nuxt 4, TypeScript, composable untuk state alur, server route Nitro hanya sebagai proxy tipis ke `apps/api` (menyembunyikan alamat dan secret API, meneruskan SSE progress). Logika berat TIDAK dijalankan di Nuxt.
- Render: paket renderer Remotion di server, dengan Chromium dan ffmpeg.
- Media: yt-dlp dan ffmpeg sebagai proses eksternal.
- Antrian job: mulai dengan antrian in-memory berbasis file status, desain agar mudah diganti Redis nanti.

## Aturan global
1. Kerjakan HANYA fase yang diminta. Jangan loncat ke fase lain.
2. Semua nilai visual, timing, warna, dan teks berasal dari satu objek konfigurasi bertipe kuat. Tidak ada konstanta tersebar.
3. Animasi Remotion harus murni fungsi dari frame. Dilarang memakai CSS transition atau animation, dan dilarang memakai random yang tidak berbasis seed.
4. Setiap sumber lirik adalah adapter terpisah dengan antarmuka yang sama. Satu sumber gagal tidak boleh menjatuhkan yang lain.
5. Semua panggilan jaringan eksternal punya timeout, penanganan error, dan log yang jelas. Jangan pernah membiarkan job menggantung.
6. Jangan menyimpan atau menampilkan lirik utuh di log. Simpan hanya yang perlu untuk job, dan hapus otomatis setelah masa retensi.
7. Jangan pernah hardcode secret. Gunakan variabel lingkungan dan sediakan file contoh.
8. Setiap fase harus punya tes otomatis untuk logika murni (parser, skor, timeline) dan satu skrip verifikasi manual.
9. Sebelum menulis kode, jelaskan rencana singkat file yang akan dibuat atau diubah, lalu eksekusi. Setelah selesai, jalankan typecheck dan tes, lalu laporkan hasilnya jujur, termasuk yang belum beres.
10. Jika ada pilihan desain yang ambigu, pilih yang paling sederhana dan catat keputusannya di `docs/decisions.md`.

## Setup umum
- Pasang Bun, Node 22, ffmpeg, yt-dlp, dan Chromium (atau gunakan browser bawaan Remotion jika jaringan mengizinkan).
- Inisialisasi workspace, pasang dependensi, jalankan typecheck.
