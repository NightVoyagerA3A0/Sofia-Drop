#!/usr/bin/env bash
set -euo pipefail
set +x
umask 077
cd "$(dirname "${BASH_SOURCE[0]}")"
source ./account.sh

case "${1:-linux}" in
  linux)
    [[ $EUID == 0 ]] || { echo '请用 sudo bash reset.sh 运行。' >&2; exit 1; }
    nodebin=/opt/sofia-drop/node
    [[ -x "$nodebin" ]] || nodebin=$(command -v node)
    runner=("$nodebin")
    database=/var/lib/sofia-drop/data.db
    restart=(systemctl try-restart sofia-drop.service)
    ;;
  docker)
    runner=(docker compose exec -T drop node)
    database=/data/data.db
    restart=(docker compose restart drop)
    ;;
  *) echo '用法：sudo bash reset.sh 或 bash reset.sh docker' >&2; exit 2 ;;
esac

account() {
  "${runner[@]}" -e '
    const fs = require("node:fs")
    const { DatabaseSync } = require("node:sqlite")
    const { randomBytes, scryptSync } = require("node:crypto")
    const [path, name, previous] = process.argv.slice(1)
    if (!fs.lstatSync(path).isFile()) throw Error("找不到 Sofia Drop 数据库")
    const db = new DatabaseSync(path, { readOnly: name === undefined })
    db.exec("PRAGMA busy_timeout=5000; PRAGMA trusted_schema=OFF")
    const row = db.prepare("SELECT username FROM login WHERE id=1").get()
    if (!row || !/^[a-zA-Z0-9_.-]{1,64}$/.test(row.username)) throw Error("未找到本地账户")
    if (name === undefined) {
      console.log(row.username)
    } else {
      const pw = fs.readFileSync(0, "utf8")
      if (!/^[a-zA-Z0-9_.-]{1,64}$/.test(name) || pw !== pw.trim() ||
          [...pw].length < 12 || [...pw].length > 128 || /[\x00-\x1f\x7f]/.test(pw))
        throw Error("请检查用户名和密码")
      const salt = randomBytes(16).toString("hex")
      const verifier = "scrypt-v1:" + salt + ":" + scryptSync(pw, salt, 32).toString("hex")
      const result = db.prepare("UPDATE login SET username=?,verifier=? WHERE id=1 AND username=?")
        .run(name, verifier, previous)
      if (result.changes !== 1) throw Error("用户名已变更，请重新运行脚本")
    }
    db.close()
  ' -- "$database" "$@"
}

current=$(account </dev/null)
printf '当前用户名：%s\n' "$current"
printf '1. 重置密码\n2. 重置用户名和密码\n直接回车退出。重置后会重启服务。\n请选择：'
IFS= read -r choice
case "$choice" in
  '') exit 0 ;;
  1) username=$current ;;
  2) prompt_username "$current" ;;
  *) echo '已取消。'; exit 2 ;;
esac
prompt_password
printf '%s' "$first" | account "$username" "$current"
unset first
if ! "${restart[@]}"; then
  echo '账户已更新，但服务重启失败。请手动重启服务使新凭据生效。' >&2
  exit 1
fi
printf '账户已更新，请使用 %s 和新密码登录。\n' "$username"
