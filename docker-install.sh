#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
docker compose version >/dev/null
address=${1:-}
port=${2:-8445}
if [[ -z "$address" ]]; then read -rp '访问域名或 IPv4 地址: ' address; fi
cfg=$PWD/.runtime
source ./setup.sh
setup_password docker run --rm -i --network none node:24-bookworm-slim node
# Only the parent is traversable by the installer. Mount files individually.
chmod 700 "$cfg"
chmod 444 "$cfg/password" "$cfg/key.pem" "$cfg/cert.pem"
export DROP_PORT="$port"
docker compose config -q
docker compose up -d --build --wait --wait-timeout 90
echo "https://$address:$port/"
