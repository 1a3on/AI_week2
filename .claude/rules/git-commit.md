# Git Commit 規則
- 格式：`type: 描述`（繁體中文，一句話說明改了什麼）。
- type：`feat`、`fix`、`docs`、`style`、`refactor`、`test`、`chore`。
- 一個 commit 只做一件事。
- 禁止提交：`.env`（`.env.example` 除外）、`*.sqlite*`、`*.db`、`node_modules/`、`public/css/output.css`、`.claude/*.local.json`。
- 提交前執行 `npm test`。
- 只在使用者要求時 commit 或 push。
