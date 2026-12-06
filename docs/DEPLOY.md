# Deploy (non-Docker: VPS + Vercel)

Arsitektur: **Web Nuxt di Vercel**, **API+worker di VPS** (tanpa Docker), di belakang nginx (TLS). API bind `127.0.0.1:2001` (port < 3000). SSE dihubungkan langsung browser → domain API (Vercel serverless tak andal untuk SSE).

## 1) API di VPS
```bash
# di VPS, repo di /opt/lyric-video
cp .env.example .env      # sesuaikan: CORS_ORIGINS = domain Vercel, CHROMIUM_PATH=/usr/bin/chromium
sudo REPO=/opt/lyric-video bash apps/api/deploy/deploy-vps.sh
# DNS: api.example.com -> IP VPS, lalu:
sudo certbot --nginx -d api.example.com
```
- systemd: `systemctl status lyric-api` • log: `journalctl -u lyric-api -f`
- health: `curl -s http://127.0.0.1:2001/health`
- nginx SSE sudah `proxy_buffering off`.

## 2) Web di Vercel
- Import repo, root `apps/web`, framework Nuxt (preset `vercel` sudah diset).
- Env (dashboard Vercel):
  - `API_BASE=http://127.0.0.1:2001` (server-only, proxy Nitro) — atau `https://api.example.com` bila proxy tak dipakai.
  - `API_BASE_BROWSER=https://api.example.com` (publik, untuk SSE).
- Deploy. `CORS_ORIGINS` di VPS harus memuat domain Vercel (`https://<app>.vercel.app`).

## Perbarui yt-dlp (cron VPS)
```bash
curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp
```

## Keamanan
- Input divalidasi skema; URL allowlist domain; sanitasi nama file; tanpa eksekusi string user.
- Header keamanan + CORS ketat; proxy Nitro allowlist rute.
- Rate limit per IP (search/job), batas ukuran upload, batas job aktif.
- `PUBLIC_MODE=true` → hanya audio unggahan. Service non-root; secret tidak di image/repo.

## Belum teruji (jujur)
- `deploy-vps.sh` & build Vercel belum dijalankan di lingkungan ini (butuh akses VPS + akun Vercel).
- Health hijau, rate limit uji beban, render nyata, SSE direct — perlu diverifikasi di produksi.