# FASE 5 — Timeline builder (sinkron ketikan dengan lirik)

## Konteks
Setelah lirik bertimestamp dan kode per baris tersedia, kita perlu menghitung keyframe ketikan untuk composition: kapan tiap baris mulai diketik, secepat apa, kapan popup muncul, dan kapan adegan penutup dimulai. Pola waktu dapat dipelajari dari `packages/video/src/script.ts` (keyframe berupa pasangan waktu dan indeks karakter, popup dengan waktu buka, pilih, dan terima).

## Tugas
1. Pemilih rentang: dari daftar lirik bertimestamp, user memilih baris awal dan akhir; durasi klip = dari awal baris awal sampai akhir baris akhir ditambah jeda singkat. Batas klip minimal dan maksimal dikonfigurasi.
2. Pembangun keyframe:
   - Baris kode mulai diketik sedikit sebelum lirik dinyanyikan (lead kecil) dan selesai sebelum lirik berikutnya dimulai.
   - Kecepatan ketik dihitung dari panjang baris dan durasi yang tersedia, dengan batas kecepatan atas dan bawah agar tidak terlihat aneh. Bila durasi terlalu pendek, ketik lebih cepat; bila terlalu panjang, tambahkan jeda di awal, bukan melambat tidak wajar.
   - Jika ada timing per kata, selaraskan puncak ketikan pada kata-kata utama.
   - Tanpa timestamp: bagi rata sepanjang klip dengan jeda antar baris.
3. Popup IntelliSense: tempatkan pada baris yang ditandai, hitung waktu buka, pergerakan pilihan, dan terima agar muat dalam durasi baris itu; bila durasi terlalu pendek (di bawah ambang), lewati popup.
4. Baris penutup (kurung tutup) diketik cepat setelah baris lirik terakhir.
5. Outro 4 detik ditambahkan setelah klip: kamera turun ke terminal, ketik perintah, error muncul, pull-back, whoosh, fade-out. Semua waktu relatif terhadap akhir klip.
6. Hasil akhir: satu objek `VideoConfig` lengkap yang divalidasi oleh skema Fase 1.
7. Fungsi pratinjau data (bukan video): ringkasan jadwal per baris untuk ditampilkan di UI.

## Aturan khusus
- Semua fungsi murni dan deterministik.
- Tangani kasus tepi: baris lirik sangat pendek, jeda panjang antar baris (instrumental), baris tumpang tindih, durasi klip hampir nol.

## Setup
- Tidak ada dependensi baru yang wajib; gunakan fixture lirik bertimestamp buatan sendiri.

## Kriteria selesai
- Tes membuktikan: tidak ada keyframe yang mundur, setiap baris selesai sebelum baris berikutnya, kecepatan ketik dalam batas, dan durasi total = klip + outro.
- Config hasil builder lolos validasi dan bisa dirender (cek dengan still di beberapa frame).
