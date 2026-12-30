---
paths:
  - "views/**"
  - "public/js/**"
  - "public/css/**"
---

# 設計系統規則（含 Figma 轉程式）
完整說明見 `docs/design/design-spec.md`。

## 技術
- EJS 模板 + Vue 3（CDN，無打包、無 `.vue` 檔）+ Tailwind CSS 4。
- Token 在 `public/css/input.css` 的 `@theme`；沒有 `tailwind.config.js`。
- 共用版型在 `views/layouts/`、`views/partials/`；頁面在 `views/pages/`，邏輯在 `public/js/pages/`。

## 顏色與字體
- 只用 token，不寫色碼，也不用 Tailwind 預設灰階做介面（後台狀態標籤除外）。
- `rose-primary` 只給購買行動、價格與錯誤；大色面與選取狀態用 `leaf`。
- 標題 `font-display`、內文 `font-sans`；`font-note` 只用於花卡語氣的短句。
- 不用 `style="font-family: ..."`。

## 元件（`@layer components`，優先重用）
`btn` + `btn-primary`／`btn-outline`／`btn-lg`、`panel`、`page-title`、`field`、`field-label`、`field-error`、`stepper`、`price`、`spinner`。

## 版面與素材
- 前台容器 `max-w-6xl`；手機優先，390px 寬不得水平捲動，寬表格包 `overflow-x-auto`。
- 圓角：按鈕 `rounded-full`、卡片與圖片 `rounded-lg`、大色面 `rounded-xl`。
- 商品圖直幅 `aspect-[4/5]` + `object-cover`；圖片用外部網址（`image_url`），沒有本機素材庫。
- 不用 emoji 當圖示；專案沒有圖示套件，不要為此新增。
- Vue 根元素加 `v-cloak`。

## 文案
- 繁體中文、直白、按鈕寫出動作（「加入購物車」）。
- 促銷訊息必須是真的：不做假倒數、假庫存、假評價。

## Figma 轉程式
1. 先取 `get_design_context` 與 `get_screenshot`。
2. 輸出的 React 只當參考，改寫成 EJS + Vue 全域版。
3. 顏色、字體對應到上列 token；Figma 出現新值先補 token，不寫死。
4. 改完執行 `npm run css:build`，對照截圖。
