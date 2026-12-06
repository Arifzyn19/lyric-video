# FASE 3 — Media service (yt-dlp, upload sendiri, potong audio)

## Konteks
Video butuh audio lagu yang dipotong sesuai rentang lirik yang dipilih. Sumber audio: yt-dlp dari link YouTube (atau hasil pencarian dari judul), atau file yang diunggah user sebagai jalur cadangan. YouTube sering memblokir yt-dlp dari IP datacenter, jadi harus ada penanganan cookies dan proxy.

## Tugas
1. Metadata: dari link atau pencarian, ambil judul, artis, durasi, thumbnail, dan id video lewat yt-dlp tanpa mengunduh media.
2. Pencarian: bila user hanya memberi judul dan artis, cari kandidat video, prioritaskan versi audio/lirik resmi, dan cocokkan durasi dengan hasil lyric resolver.
3. Unduh audio saja dengan format terbaik, simpan di direktori kerja per job.
4. Jalur upload: terima file audio dari user, validasi tipe dan ukuran maksimum, baca durasi dengan ffprobe.
5. Pemotong: menerima rentang mulai dan selesai (detik), menghasilkan audio terpotong dengan fade-in singkat dan fade-out di akhir, dalam format yang aman untuk Remotion. Durasi hasil = durasi klip + durasi outro, dengan outro diisi fade-out menuju senyap.
6. Penanganan kegagalan yt-dlp: deteksi pesan blokir/login/bot, kembalikan error terstruktur yang membuat UI menawarkan upload manual. Dukungan file cookies dan proxy lewat variabel lingkungan.
7. Pembersihan: hapus file kerja otomatis setelah job selesai atau kedaluwarsa.
8. Endpoint API untuk metadata, pencarian, unduh, upload, dan potong.

## Aturan khusus
- Batasi durasi lagu maksimum dan ukuran file agar server tidak habis disk.
- Jangan pernah menjalankan perintah dengan string yang dirakit dari input user; gunakan argumen terpisah dan validasi URL hanya ke domain yang diizinkan.
- Jalankan yt-dlp dengan timeout dan batas ukuran.
- Sertakan peringatan di dokumentasi bahwa unduh dari YouTube melanggar ToS dan hasilnya hanya untuk pemakaian pribadi.

## Setup
- Pasang yt-dlp dan ffmpeg; perbarui yt-dlp berkala (jadwalkan di Fase 8).
- Siapkan folder kerja dan variabel lingkungan untuk cookies dan proxy.

## Kriteria selesai
- Dari link YouTube, audio terpotong dengan rentang tertentu dihasilkan dan durasinya akurat.
- Upload file menghasilkan hasil yang sama.
- Simulasi blokir yt-dlp menghasilkan error yang bisa dibaca UI.
- Tes untuk validasi URL, hitungan rentang, dan pembersihan file lulus.
