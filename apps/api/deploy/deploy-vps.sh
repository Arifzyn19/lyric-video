#!/usr/bin/env bash
# Deploy API+worker ke VPS (tanpa Docker). Jalankan DI VPS sebagai root/sudo.
# Asumsi: repo sudah ada di /opt/lyric-video (atau set REPO).
set -euo pipefail
REPO="${REPO:-/opt/lyric-video}"
APP_USER="${APP_USER:-lyric}"
API_PORT="${API_PORT:-2001}"

echo "== install paket dasar =="
apt-get update
apt-get install -y curl ca-certificates python3 ffmpeg chromium nginx

echo "== install Bun =="
if ! command -v bun >/dev/null; then
  curl -fsSL https://bun.sh/install | bash
fi
BUN_BIN="$HOME/.bun/bin/bun"
[ -x "$BUN_BIN" ] || BUN_BIN="$(command -v bun)"
ln -sf "$BUN_BIN" /usr/local/bin/bun

echo "== install yt-dlp =="
curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp
chmod a+rx /usr/local/bin/yt-dlp

echo "== user layanan =="
id "$APP_USER" >/dev/null 2>&1 || useradd --system --create-home --home-dir "$REPO" "$APP_USER"

echo "== deps API =="
cd "$REPO/apps/api"
bun install --production

echo "== folder data =="
mkdir -p "$REPO/data"/{media,work,store,bundle}
chown -R "$APP_USER":"$APP_USER" "$REPO"

echo "== systemd =="
cp "$REPO/apps/api/deploy/lyric-api.service" /etc/systemd/system/lyric-api.service
sed -i "s#WorkingDirectory=.*#WorkingDirectory=$REPO#" /etc/systemd/system/lyric-api.service
systemctl daemon-reload
systemctl enable --now lyric-api.service

echo "== nginx =="
cp "$REPO/apps/api/deploy/nginx-api.conf" /etc/nginx/sites-available/lyric-api
ln -sf /etc/nginx/sites-available/lyric-api /etc/nginx/sites-enabled/lyric-api
nginx -t && systemctl reload nginx

echo "== selesai =="
echo "API di http://127.0.0.1:$API_PORT ; nginx di :443 (api.example.com)"
echo "Set DNS api.example.com -> IP VPS, lalu: certbot --nginx -d api.example.com"