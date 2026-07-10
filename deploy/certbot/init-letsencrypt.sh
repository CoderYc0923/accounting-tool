#!/bin/sh
# Let's Encrypt 首次证书申请脚本
# 用法: DOMAIN=your.domain.com EMAIL=you@example.com ./init-letsencrypt.sh

set -e

if [ -z "$DOMAIN" ] || [ -z "$EMAIL" ]; then
  echo "请设置 DOMAIN 和 EMAIL 环境变量"
  echo "示例: DOMAIN=account.example.com EMAIL=admin@example.com ./init-letsencrypt.sh"
  exit 1
fi

DATA_PATH="./deploy/certbot"
mkdir -p "$DATA_PATH/www" "$DATA_PATH/conf"

echo ">>> 申请证书: $DOMAIN"

docker compose -f docker-compose.prod.yml run --rm certbot certonly \
  --webroot \
  --webroot-path=/var/www/certbot \
  --email "$EMAIL" \
  --agree-tos \
  --no-eff-email \
  -d "$DOMAIN"

echo ">>> 证书申请完成，重启 Nginx:"
echo "docker compose -f docker-compose.prod.yml restart nginx"
