# FASE 4 — Lirik menjadi kode (LLM)

## Konteks
Setiap baris lirik harus menjadi satu baris kode yang valid secara sintaks dan "terbaca" seperti cerita: fungsi utama, variabel, pemanggilan, kondisi, dan baris terakhir berupa error yang menjadi punchline. Contoh yang sudah jadi (video "dumes.ts") ada di `packages/video`: lirik Jawa diterjemahkan menjadi pemanggilan metode, objek opsi, kondisi if, dan throw new Error pada baris terakhir. Gunakan itu sebagai contoh few-shot.

## Tugas
1. Modul generator menerima daftar baris lirik terpilih (teks saja), bahasa kode tujuan (TypeScript atau Python), dan nama fungsi/berkas yang diturunkan dari judul lagu (aman sebagai identifier).
2. Prompt sistem untuk LLM menetapkan aturan: satu baris kode per baris lirik, urutan sama, identifier dalam camelCase atau snake_case sesuai bahasa, boleh memakai kata lirik asli sebagai nama (seperti nama metode), gaya cerita, dan baris lirik terakhir menjadi pesan error atau pernyataan penutup yang jelas.
3. Keluaran terstruktur: daftar objek dengan indeks lirik, teks kode, tingkat indentasi, dan flag apakah baris cocok memicu popup IntelliSense (maksimal satu per lagu, pilih baris berisi pemanggilan metode pada objek).
4. Struktur kode otomatis: baris pembuka fungsi dan penutup kurung ditambahkan oleh sistem, bukan oleh LLM. Blok if dan penutupnya dihitung dari indentasi.
5. Validasi ketat sebelum diterima: jumlah baris sama dengan jumlah lirik, panjang baris maksimum (agar muat di layar vertikal setelah zoom), kurung seimbang, tidak ada karakter kontrol, dan lolos parse sintaks dasar untuk bahasa tujuan. Bila gagal, ulangi dengan pesan koreksi (maksimal tiga kali), lalu fallback ke template deterministik tanpa LLM (setiap lirik menjadi pemanggilan string sederhana).
6. Mode manual: izinkan user menimpa kode per baris.
7. Konfigurasi penyedia LLM lewat variabel lingkungan; bungkus dalam antarmuka tipis supaya model mudah diganti.
8. Batasi jumlah baris lirik (misal maksimal 16) dan jumlah karakter per baris.

## Aturan khusus
- Lirik dikirim ke LLM seperlunya dan tidak disimpan di log.
- Hasil harus deterministik sebisa mungkin: suhu rendah dan cache berdasarkan hash lirik + bahasa.
- Filter keluaran: tolak kode yang berisi pemanggilan jaringan, eval, atau hal berbahaya; ini hanya teks tampilan, tidak pernah dieksekusi.

## Setup
- Variabel lingkungan untuk kunci API dan nama model.
- Fixture uji berisi daftar lirik buatan sendiri.

## Kriteria selesai
- Untuk lirik contoh, hasil lolos semua validasi dan terlihat natural di layar.
- Tes untuk validator (kurung, panjang, jumlah baris) dan fallback deterministik lulus.
- Mode tanpa LLM tetap menghasilkan video yang layak.
