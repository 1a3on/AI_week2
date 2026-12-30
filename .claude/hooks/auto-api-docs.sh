#!/usr/bin/env bash
# PostToolUse (Edit|Write)：路由檔變更後重新產生 openapi.json。
file=$(node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{process.stdout.write(JSON.parse(s).tool_input?.file_path??"")})')
case "$file" in
  */src/routes/*.js) ;;
  *) exit 0 ;;
esac
cd "$CLAUDE_PROJECT_DIR" || exit 0
if ! out=$(node generate-openapi.js 2>&1); then
  printf 'openapi.json 產生失敗：\n%s\n' "$out" >&2
  exit 2
fi
