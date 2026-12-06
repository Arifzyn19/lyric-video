# FASE 7 — Web UI Nuxt, satu halaman, 3 langkah

## Konteks
UI untuk orang awam, bukan editor. Tiga langkah linear dalam satu halaman: Isi, Gaya, Generate. Tanpa timeline, tanpa preview video live. Cukup satu gambar pratinjau statis untuk tema. Mobile-first karena banyak pengguna di ponsel. Dibangun dengan Nuxt 4 (Vue 3, TypeScript). Seluruh pekerjaan berat tetap di `apps/api`; Nuxt hanya menampilkan UI dan meneruskan permintaan lewat server route Nitro yang tipis.

## Tugas
1. Inisialisasi `apps/web` dengan Nuxt 4 dan TypeScript strict. Konfigurasi runtime untuk alamat `apps/api` (hanya di sisi server, tidak terekspos ke browser).
2. Server route Nitro sebagai proxy tipis: meneruskan pencarian lirik, pembuatan kode, upload audio, pembuatan job, status, unduh, dan stream progress (SSE) ke `apps/api`. Pakai allowlist rute, teruskan status dan error apa adanya, dan jangan mem-buffer SSE atau file besar.
3. Satu halaman dengan state alur yang dikelola di satu composable (langkah aktif, hasil pencarian, lirik terpilih, rentang, kode, gaya, job). Tidak ada router berlapis.
4. Langkah 1 — Isi:
   - Kolom judul dan artis, atau tempel link YouTube; tombol Cari.
   - Daftar sumber lirik dengan status per sumber (mencari, ditemukan, tidak ada, gagal) seperti pemilih "Sumber lirik" di aplikasi chord; opsi Otomatis terpilih default, user dapat memilih sumber tertentu.
   - Daftar baris lirik; user menandai baris awal dan akhir klip. Tampilkan durasi klip dan peringatan bila di luar batas.
   - Alternatif: tempel lirik manual, upload file lrc, dan upload audio sendiri; tawarkan upload audio otomatis saat yt-dlp mengembalikan error terstruktur.
5. Langkah 2 — Gaya:
   - Nama file pada tab (default dari judul), bahasa kode, tema siap pakai, warna bloom, ukuran video (9:16, 1:1, 16:9), kualitas (cepat atau penuh).
   - Tombol "Buat kode dari lirik" memanggil Fase 4; tampilkan hasil per baris dan izinkan edit teks kode.
   - Satu gambar pratinjau still dari endpoint Fase 6, diperbarui saat tema berubah dengan debounce.
6. Langkah 3 — Generate:
   - Tombol Generate, halaman progress (posisi antrian, persen, perkiraan sisa waktu) lewat SSE dengan fallback polling.
   - Setelah selesai: pemutar video, tombol unduh, tombol buat ulang dengan gaya lain.
7. Error ramah dalam Bahasa Indonesia, tombol coba lagi, dan jalur alternatif (upload manual).
8. Simpan draf di penyimpanan lokal browser; hidrasi hanya di sisi klien agar tidak terjadi mismatch SSR.
9. Aksesibilitas dan responsif: tombol besar, kontras baik, layar sempit, keadaan loading jelas.
10. SEO dasar dan judul halaman; footer catatan legal singkat (pemakaian pribadi, hak cipta lagu dan lirik).

## Aturan khusus
- Ikon hanya dari Lucide (versi Vue).
- Komponen kecil dan terpisah; auto-import Nuxt dimanfaatkan, tapi logika alur tetap di satu composable.
- Semua teks UI Bahasa Indonesia, dikumpulkan agar mudah diterjemahkan.
- Jangan memuat video berat sebelum job selesai.
- Jangan menjalankan yt-dlp, ffmpeg, atau render di proses Nuxt.
- Validasi input di server route sebelum meneruskan ke API.

## Setup
- Buat `apps/web` dengan perintah inisialisasi Nuxt, pasang paket ikon Lucide untuk Vue, dan hubungkan ke workspace.
- Variabel lingkungan: alamat API (server-only).

## Kriteria selesai
- Alur penuh jalan dari ponsel: cari lagu, pilih rentang, buat kode, generate, unduh.
- Error yt-dlp memunculkan tawaran upload audio.
- Progress SSE melewati proxy tanpa tertahan.
- Pratinjau tema berubah saat warna diubah.
- Build produksi Nuxt berjalan sebagai server Node.
