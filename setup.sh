#!/usr/bin/env bash
# Shared setup for both installers. Caller supplies cfg, address, port.
set -euo pipefail
umask 077
if [[ ! "$address" =~ ^[a-zA-Z0-9]([a-zA-Z0-9.-]*[a-zA-Z0-9])?$ || ! "$port" =~ ^[1-9][0-9]{0,4}$ ]] || (( port < 1024 || port > 65535 )); then
  echo "请输入 IPv4 或域名及 1024 至 65535 之间的端口。" >&2; exit 2
fi
command -v openssl >/dev/null || { echo "需要 OpenSSL 1.1.1 或更新版本"; exit 1; }
mkdir -p "$cfg"
chmod 700 "$cfg"
if [[ -f "$cfg/address" ]] && [[ "$(cat "$cfg/address")" != "$address" ]]; then
  echo "已有其他地址的配置，停止以免覆盖证书。"; exit 1
fi
printf '%s\n' "$address" > "$cfg/address"
setup_password() {
  local first again username=sofia confirm_username
  if [[ -s "$cfg/password" ]]; then
    if grep -Eq '^scrypt-v1:[a-f0-9]{32}:[a-f0-9]{64}:[a-zA-Z0-9_.-]{1,64}$' "$cfg/password"; then return; fi
    # Existing installations used a plaintext bootstrap password.
    first=$(cat "$cfg/password")
  else
    while true; do
      printf '用户名（默认 sofia）: ' >&2
      IFS= read -r username || return 1
      username=${username:-sofia}
      if [[ ! "$username" =~ ^[a-zA-Z0-9_.-]{1,64}$ ]]; then
        echo '用户名限 1 至 64 位，可用英文字母、数字、点、下划线和短横线。' >&2
        continue
      fi
      printf '再次输入用户名（默认 sofia）: ' >&2
      IFS= read -r confirm_username || return 1
      if [[ "$username" == "${confirm_username:-sofia}" ]]; then break; fi
      echo '两次输入的用户名不一致，请重新设置。' >&2
    done
    while true; do
      printf '设置登录密码（12 至 128 个字符）: ' >&2
      IFS= read -rs first || return 1
      printf '\n' >&2
      if (( ${#first} < 12 || ${#first} > 128 )) || [[ "$first" =~ ^[[:space:]]|[[:space:]]$|[[:cntrl:]] ]]; then
        echo '请输入 12 至 128 个字符，首尾不能有空格。' >&2
        continue
      fi
      printf '再次输入登录密码: ' >&2
      IFS= read -rs again || return 1
      printf '\n' >&2
      if [[ "$first" == "$again" ]]; then break; fi
      echo '两次密码不一致，请重新设置。' >&2
    done
  fi
  local encoded
  encoded=$(printf '%s' "$first" | "$@" -e '
    const c=require("node:crypto"), p=require("node:fs").readFileSync(0,"utf8").trim()
    if(Buffer.byteLength(p)<12) process.exit(1)
    const salt=c.randomBytes(16).toString("hex")
    console.log("scrypt-v1:"+salt+":"+c.scryptSync(p,salt,32).toString("hex"))
  ')
  [[ "$encoded" =~ ^scrypt-v1:[a-f0-9]{32}:[a-f0-9]{64}$ ]] || return 1
  printf '%s:%s\n' "$encoded" "$username" > "$cfg/password.new"
  mv -f "$cfg/password.new" "$cfg/password"
}
if [[ ! -e "$cfg/key.pem" && ! -e "$cfg/cert.pem" ]]; then
  kind=DNS
  if [[ "$address" =~ ^[0-9.]+$ ]]; then kind=IP; fi
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -sha256 -days 365 \
    -subj "/CN=Sofia Drop" -addext "subjectAltName=$kind:$address" \
    -addext 'basicConstraints=critical,CA:FALSE' -addext 'extendedKeyUsage=serverAuth' \
    -keyout "$cfg/key.pem.new" -out "$cfg/cert.pem.new"
  mv "$cfg/key.pem.new" "$cfg/key.pem"
  mv "$cfg/cert.pem.new" "$cfg/cert.pem"
fi
test -s "$cfg/key.pem" && test -s "$cfg/cert.pem"
openssl x509 -in "$cfg/cert.pem" -noout -fingerprint -sha256 -enddate -checkend 0
echo "https://$address:$port/  请先核对证书指纹，再输入密码。"
