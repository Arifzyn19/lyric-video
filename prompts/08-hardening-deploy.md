# FASE 8 — Hardening dan deploy

## Konteks
Tool ini menjalankan proses eksternal berat (yt-dlp, ffmpeg, Chromium) dan memproses konten berhak cipta. Fase ini membuatnya aman, stabil, dan bisa dideploy.

## Tugas
1. Docker: satu image untuk API+worker dengan Chromium, ffmpeg, yt-dlp, font lokal, dan pengguna non-root; satu image untuk web Nuxt (output server Node dari build Nuxt, bukan statis, karena ada proxy Nitro dan SSE). Sediakan compose untuk menjalankan semuanya dengan volume untuk folder kerja.
2. Pembaruan yt-dlp otomatis terjadwal, dengan pengecekan versi saat start dan log bila usang.
3. Rate limit per IP untuk pencarian, unduh, dan pembuatan job; batas job aktif per pengguna; batas ukuran upload; captcha atau token sederhana bila terbuka untuk publik.
4. Keamanan: validasi semua input dengan skema, allowlist domain untuk URL, sanitasi nama file, tidak ada eksekusi perintah dari string user, header keamanan, CORS ketat, dan pastikan proxy Nitro tidak bisa dipakai membuka alamat selain `apps/api` (allowlist rute).
5. Observabilitas: log terstruktur tanpa isi lirik, metrik durasi render dan tingkat gagal per sumber lirik, dan health check yang memeriksa Chromium, ffmpeg, dan yt-dlp.
6. Retensi dan privasi: penghapusan otomatis semua file pengguna, halaman kebijakan singkat, dan tombol hapus sekarang pada hasil.
7. Uji beban ringan: beberapa job bersamaan, pastikan antrian menahan dan memori stabil.
8. Dokumentasi: README deploy, daftar variabel lingkungan, panduan cookies/proxy untuk yt-dlp, dan panduan menaikkan kapasitas render (lebih banyak core atau Remotion Lambda).
9. Catatan legal di dokumentasi: lisensi Remotion untuk penggunaan komersial, ToS YouTube, dan hak cipta lirik/lagu. Jelaskan bahwa mode publik sebaiknya hanya memakai audio unggahan user.

## Aturan khusus
- Jangan menyimpan secret di image atau repo.
- Semua batas (durasi, ukuran, antrian, retensi) dapat diatur lewat variabel lingkungan dengan default aman.
- Laporkan jujur bagian yang belum teruji.

## Setup
- Docker dan compose, domain dan reverse proxy sesuai pilihan hosting.

## Kriteria selesai
- Satu perintah menjalankan seluruh sistem dan alur penuh berhasil dari container.
- Health check hijau; rate limit terbukti menolak lonjakan.
- Dokumentasi cukup bagi orang lain untuk deploy tanpa bantuan.
