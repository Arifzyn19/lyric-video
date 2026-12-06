# FASE 2 — Lyric resolver (otomatis, banyak sumber)

## Konteks
Pengguna memasukkan judul dan artis, atau link YouTube. Tool harus mencari lirik dari banyak sumber secara paralel, lalu memilih yang paling cocok secara otomatis, seperti pemilih "Sumber lirik" dengan opsi Otomatis di aplikasi chord. Jika repo atau backend aplikasi chord (resolver lirik multi-sumber) tersedia, pelajari dan porting logikanya; jangan menulis dari nol bila sudah ada.

## Tugas
1. Definisikan antarmuka adapter: menerima query (judul, artis, durasi opsional, album opsional) dan mengembalikan kandidat lirik atau kosong. Kandidat memuat: nama sumber, tipe sinkron (tanpa timestamp, per baris, per kata), daftar baris dengan waktu mulai, durasi lagu yang dilaporkan sumber, dan judul/artis yang ditemukan.
2. Implementasi adapter bertahap:
   - Wajib: LrcLib (API publik terdokumentasi), YouTube Subtitle (lewat yt-dlp, mendukung subtitle manual dan otomatis), YouTube Music.
   - Opsional, tiap adapter berdiri sendiri dan dapat dimatikan lewat konfigurasi: BetterLyrics, SimpMusic, Paxsenix, Unison, Kugou, Zemer, LyricsPlus. Beberapa endpoint tidak resmi dan bisa berubah; bungkus rapi dan tandai statusnya.
3. Parser format: LRC standar, LRC dengan tag kata (enhanced), JSON per kata, dan SRT/VTT untuk subtitle. Normalisasi semuanya ke satu struktur internal.
4. Resolver: jalankan semua adapter paralel dengan timeout sekitar 5 detik per sumber, kumpulkan hasil, jangan gagal total bila sebagian error.
5. Skor "Otomatis": berikan bobot untuk
   - tipe sinkron (kata lebih tinggi dari baris, baris lebih tinggi dari polos),
   - kecocokan durasi dalam toleransi sekitar 3 detik untuk menghindari versi remix atau live,
   - kemiripan judul dan artis (fuzzy, abaikan tanda baca, huruf besar, dan sufiks seperti "official video"),
   - jumlah baris yang masuk akal dan tidak kosong,
   - prioritas sumber sebagai pemutus seri.
6. Fallback berjenjang: bila tidak ada yang sinkron, pakai lirik polos terbaik dan tandai "timing akan dibagi rata".
7. Endpoint API: cari lirik (mengembalikan semua kandidat dengan skor dan status per sumber, supaya UI bisa menampilkan daftar seperti di aplikasi chord) dan pilih kandidat tertentu secara manual.
8. Cache hasil pencarian untuk query yang sama dengan masa berlaku singkat.

## Aturan khusus
- Status per sumber: mencari, ditemukan, tidak ada, gagal, nonaktif.
- Satu adapter yang error atau lambat tidak boleh memblokir hasil lain.
- Tidak ada scraping agresif; hormati rate limit dan beri User-Agent yang jelas.
- Jangan log isi lirik, cukup metadata dan jumlah baris.

## Setup
- bun add untuk fuzzy matching dan parser yang diperlukan
- pasang yt-dlp dan pastikan bisa dipanggil dari proses server
- siapkan fixture uji berisi beberapa LRC, SRT, dan VTT contoh buatan sendiri (bukan lirik nyata berhak cipta)

## Kriteria selesai
- Tes parser lulus untuk semua format dan kasus tepi (baris kosong, timestamp ganda, tag kata).
- Tes skor membuktikan: sinkron mengalahkan polos, durasi salah dihukum, judul tidak mirip ditolak.
- Skrip verifikasi manual menampilkan tabel status tiap sumber untuk satu lagu contoh.
- Mematikan satu adapter atau memutus jaringannya tidak merusak hasil lain.
