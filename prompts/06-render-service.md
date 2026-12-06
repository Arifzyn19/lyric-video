# FASE 6 — Render service (antrian, progress, mux audio)

## Konteks
Render video itu berat: pada 1 core, 54 detik video 1080x1920 60fps butuh sekitar 25 menit. Server harus merender di latar belakang, melaporkan progress, dan tidak runtuh bila banyak permintaan. Target minimal 4 core; opsi lanjutan: Remotion Lambda.

## Tugas
1. Bundel project Remotion sekali saat server start dan pakai ulang untuk semua job.
2. Worker render: ambil `VideoConfig`, pilih composition dengan input props, render ke H.264 dengan CRF sekitar 18, audio sudah dimuat lewat file terpotong dari Fase 3 (sajikan lewat folder statis yang bisa dibaca renderer).
3. Pengaturan: concurrency mengikuti jumlah core (jangan melebihi), pilihan browser executable lewat variabel lingkungan, mode GL yang stabil di server tanpa GPU.
4. Antrian job: status (menunggu, menyiapkan, merender, encoding, selesai, gagal, kedaluwarsa), posisi antrian, progress persen, perkiraan sisa waktu, dan pesan error terstruktur. Batas job paralel dikonfigurasi (default satu). Persist status ke disk agar tahan restart.
5. Endpoint: buat job (menerima config yang sudah divalidasi), lihat status, stream progress (SSE), unduh hasil, batalkan job.
6. Penanganan kegagalan: timeout total per job, retry satu kali untuk error sementara, pembersihan proses Chromium yang menggantung.
7. Pratinjau cepat: endpoint yang merender satu still dari config (untuk gambar pratinjau tema di UI).
8. Retensi: hapus video dan file kerja setelah beberapa jam atau hari (konfigurasi).
9. Opsi kualitas: preset "cepat" (30fps, resolusi lebih kecil) dan "penuh" (60fps, 1080x1920) agar user bisa mencoba dulu.

## Aturan khusus
- Jangan pernah merender di dalam handler request; selalu lewat worker.
- Batasi ukuran dan durasi maksimum per job; tolak config di luar batas.
- Jangan membocorkan path server di respons.
- Jalankan proses render sebagai proses terpisah supaya crash tidak menjatuhkan API.

## Setup
- Pasang paket renderer Remotion dan bundler yang versinya sama persis dengan paket video.
- Pasang Chromium dan ffmpeg; set variabel lingkungan untuk path browser.

## Kriteria selesai
- Dari config contoh, job selesai dan MP4 punya audio sinkron.
- Progress SSE bergerak; pembatalan menghentikan proses dan membersihkan file.
- Memulai ulang server saat job berjalan tidak merusak status job lain.
- Preset "cepat" jauh lebih singkat dari "penuh".
