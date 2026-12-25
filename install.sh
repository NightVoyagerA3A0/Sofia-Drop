#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ "$EUID" != 0 ]]; then echo '请用 sudo bash install.sh 服务器地址 启动'; exit 1; fi
command -v systemctl >/dev/null && [[ -d /run/systemd/system ]] || { echo '需要 systemd'; exit 1; }
address=${1:-}
port=${2:-8445}
if [[ -z "$address" ]]; then read -rp '访问域名或 IPv4 地址: ' address; fi
base=/opt/sofia-drop
cfg=/etc/sofia-drop
unit=/etc/systemd/system/sofia-drop.service
if [[ -e "$unit" ]] && ! grep -q '^Description=Sofia Drop$' "$unit"; then echo '已有同名服务'; exit 1; fi
if [[ -d "$base" && ! -f "$base/.managed" ]]; then echo '安装目录已存在'; exit 1; fi
for item in openssl curl tar xz; do
 if ! command -v "$item" >/dev/null; then
  if command -v apt-get >/dev/null; then apt-get update; apt-get install -y ca-certificates openssl curl tar xz-utils
  elif command -v dnf >/dev/null; then dnf install -y ca-certificates openssl curl tar xz
  else echo "缺少依赖 $item"; exit 1; fi
  break
 fi
done
source ./setup.sh
install -d -m 755 "$base"
touch "$base/.managed"
nodebin=$(command -v node || true)
if [[ ! -x "$nodebin" || "$nodebin" == /root/* || "$nodebin" == /home/* ]] || ! "$nodebin" -e 'process.exit(+process.versions.node.split(".")[0] >= 24 ? 0 : 1)'; then
 nodebin="$base/node"
 if [[ ! -x "$nodebin" ]]; then
  case "$(uname -m)" in
   x86_64) arch=x64; sum=fd8e59d5a511510f6a298afb548f18c7d2b1be404d8b4a27d94fbe49f56cb2d6 ;;
   aarch64) arch=arm64; sum=6ad1325edbdb5649c379b75a237147a666c95d4f9ae8d340fef2d1575d289ad2 ;;
   *) echo '请预装 Node.js 24 或以上'; exit 1 ;;
  esac
  temp=$(mktemp -d)
  trap 'rm -rf -- "$temp"' EXIT
  dist=node-v24.21.0-linux-$arch
  curl -fsSL --retry 2 "https://nodejs.org/dist/v24.21.0/$dist.tar.xz" -o "$temp/node.tar.xz"
  echo "$sum  $temp/node.tar.xz" | sha256sum -c -
  tar -xJf "$temp/node.tar.xz" -C "$temp" "$dist/bin/node"
  install -m755 "$temp/$dist/bin/node" "$nodebin"
 fi
fi
setup_password "$nodebin"
"$nodebin" test.mjs
install -m644 server.mjs index.html detect.mjs LICENSE "$base/"
cp -R model vendor "$base/"
chmod -R go-w,a+rX "$base/model" "$base/vendor"
sed -e "s|@NODE@|$nodebin|g" -e "s|@PORT@|$port|g" sofia-drop.service.in > "$unit"
chmod 644 "$unit"
systemctl daemon-reload
systemctl enable sofia-drop.service
systemctl restart sofia-drop.service
sleep 2
systemctl is-active --quiet sofia-drop.service || { echo '启动失败，请检查 journalctl -u sofia-drop'; exit 1; }
echo 'Sofia Drop 已启动'
