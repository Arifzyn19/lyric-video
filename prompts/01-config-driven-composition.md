# FASE 1 — Config-driven composition

## Konteks
`packages/video` berisi composition "Dumes". Semua data (kode, timing, warna, geometri, nama tab, perintah terminal) ada hardcode di `src/script.ts`, dan komponen `DumesVideo.tsx` membaca konstanta itu langsung. Tujuan fase ini: composition menerima SATU objek konfigurasi lewat input props, sehingga server dapat merender video apa pun tanpa mengubah kode.

## Tugas
1. Definisikan tipe dan skema validasi untuk `VideoConfig` yang mencakup:
   - Meta: fps, lebar, tinggi, durasi total (dihitung dari klip + outro, bukan diisi manual).
   - Tema: warna latar, warna teks, warna bloom, warna error, dan palet syntax (keyword, string, fungsi, variabel, komentar, boolean, kelas).
   - Editor: nama file pada tab, bahasa (mulai dari TypeScript), ukuran font, tinggi baris, teks breadcrumb dan status bar.
   - Baris kode: daftar baris, tiap baris punya teks, daftar keyframe ketikan (waktu dan indeks karakter), dan penanda apakah memicu popup IntelliSense beserta isi popup.
   - Kamera: sudut tilt dasar, amplitudo drift, zoom dasar, kekuatan denyut per baris, jarak perspektif.
   - Outro: perintah terminal, teks error, teks stack trace, durasi 4 detik, waktu whoosh.
   - Audio: path file audio yang sudah dipotong, volume, fade-out.
2. Refaktor `script.ts` menjadi modul murni yang menerima config sebagai argumen: fungsi jumlah karakter terketik, posisi kursor, tokenizer, posisi garis. Tidak ada konstanta global yang terbaca langsung dari komponen.
3. Ubah `DumesVideo.tsx` agar membaca config dari props. Daftarkan composition dengan metadata dinamis sehingga durasi mengikuti config.
4. Tokenizer: dukung dua bahasa dulu (TypeScript dan Python) lewat tabel aturan, bukan regex tunggal yang kaku. Struktur harus mudah ditambah bahasa baru.
5. Posisi popup, garis highlight, dan kamera harus dihitung dari config, bukan angka tetap.
6. Sediakan satu file config contoh yang menghasilkan video yang sama persis seperti video "dumes.ts" saat ini (regresi visual).
7. Tambahkan skrip untuk merender satu frame still dari config tertentu agar bisa dicek cepat.

## Aturan khusus
- Validasi config di batas masuk composition dan tolak dengan pesan yang jelas.
- Jangan ubah tampilan yang sudah ada. Hasil render config contoh harus identik dengan versi lama pada frame sampel.
- Pertahankan prinsip: semua animasi murni fungsi frame.

## Setup
- bun install di root
- jalankan typecheck paket video
- render still pada beberapa frame: awal, popup, baris terakhir, terminal, pull-back

## Kriteria selesai
- Tidak ada import konstanta global di komponen visual.
- Mengubah warna, nama tab, atau kode hanya lewat config dan hasilnya berubah sesuai.
- Still dari config contoh cocok dengan video lama.
- Tes untuk fungsi ketikan, posisi kursor, dan tokenizer lulus.
