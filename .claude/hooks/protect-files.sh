#!/usr/bin/env bash
# PreToolUse (Edit|Write)：阻止編輯敏感檔案。exit 2 代表阻擋。
file=$(node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{process.stdout.write(JSON.parse(s).tool_input?.file_path??"")})') || {
  echo "protect-files：無法解析 hook 輸入，已阻擋" >&2
  exit 2
}
name=${file##*/}
case "$name" in
  .env.example) exit 0 ;;
  .env|.env.*|package-lock.json|*.sqlite|*.sqlite-wal|*.sqlite-shm|*.sqlite3|*.db)
    echo "受保護的檔案，不可直接編輯：$file" >&2
    exit 2 ;;
esac
exit 0
