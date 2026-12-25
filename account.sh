#!/usr/bin/env bash
# The caller owns username and first. Never pass passwords as command arguments.
prompt_username() {
  local default_name=$1 confirm_username
  while true; do
    printf '用户名（默认 %s）: ' "$default_name" >&2
    IFS= read -r username || return 1
    username=${username:-$default_name}
    if [[ ! "$username" =~ ^[a-zA-Z0-9_.-]{1,64}$ ]]; then
      echo '用户名限 1 至 64 位，可用英文字母、数字、点、下划线和短横线。' >&2
      continue
    fi
    printf '再次输入用户名（默认 %s）: ' "$default_name" >&2
    IFS= read -r confirm_username || return 1
    if [[ "$username" == "${confirm_username:-$default_name}" ]]; then break; fi
    echo '两次输入的用户名不一致，请重新设置。' >&2
  done
}

prompt_password() {
  local again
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
}
