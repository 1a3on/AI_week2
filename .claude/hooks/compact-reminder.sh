#!/usr/bin/env bash
# SessionStart (compact)：壓縮後把 CLAUDE.md 的關鍵段落重新放回 context。
echo "context 已壓縮，以下為專案關鍵規則（摘自 CLAUDE.md）："
awk '/^## /{show = /^## (關鍵規則|必要遵守項目)/} show' "$CLAUDE_PROJECT_DIR/CLAUDE.md"
