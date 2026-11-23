# 簡報倉庫工具鏈實戰手冊（Dashi PPT + 網頁增強 + 動畫 PPTX + Cloudflare Pages）

## 1. 必備本機工具

| 角色 | 工具 | 路徑 / 指令 |
|---|---|---|
| 簡報主引擎 | `簡報大師`（Dashi PPT v0.4.5+） | `~/.mirasim/skills/簡報大師` |
| 圖片生成 | Nano Banana / `image-generator` | 3 張真實攝影配圖並行生成（禁止 3D 塑膠感） |
| 網頁增強注入 | `inject-viewer-enhancements.mjs` | `<skill-root>/scripts/inject-viewer-enhancements.mjs` |
| PPTX 動畫補齊 | `add-pptx-animations.py` | `<skill-root>/scripts/add-pptx-animations.py` |
| 線上部署 | Cloudflare Wrangler | `wrangler pages deploy` |

---

## 2. 標準指令流程（全自動化）

### Step 1：圖片素材 Staging
```bash
npm --prefix ~/.mirasim/skills/簡報大師/project run media:stage -- \
  <project-dir>/deck/final \
  <project-dir>/assets/portrait.jpg \
  <project-dir>/assets/p03.jpg \
  <project-dir>/assets/p06.jpg \
  <project-dir>/assets/p08.jpg
```

### Step 2：渲染 12 頁 `theme01` 網頁簡報並啟動本機編輯伺服器
```bash
DASHI_PPT_PREVIEW_PORT=5210 \
  ~/.mirasim/skills/簡報大師/scripts/render_goal_deck.sh \
  <project-dir>/deck/final/goal.json \
  <project-dir>/deck/final/ppt/index.html
```

### Step 3：注入網頁增強（A-/A+ 字級列、P10 直書修正、滿版置中、12 頁縮圖總覽）
```bash
node <skill-root>/scripts/inject-viewer-enhancements.mjs \
  <project-dir>/deck/final/ppt/index.html
```
- 本機開 `http://127.0.0.1:5210/`：可直接點文字改內容、按 `A- / A+` 調字級（自動存檔至 `index.html`）。
- 線上開 Cloudflare Pages：自動進入滿版 1920×1080 乾淨放映模式，右下角只留極簡翻頁／頁碼／四宮格總覽（快捷鍵 `G`）／全螢幕。

### Step 4：匯出可編輯 PPTX 並補齊原生 On-Click 動畫
```bash
npm --prefix ~/.mirasim/skills/簡報大師/project run export:pptx -- \
  <project-dir>/deck/final/ppt \
  <project-dir>/export/deck-raw.pptx \
  --title "<簡報標題>"

python3 <skill-root>/scripts/add-pptx-animations.py \
  <project-dir>/export/deck-raw.pptx \
  <project-dir>/export/deck-final.pptx
```

### Step 5：部署至 Cloudflare Pages（零編輯雜訊線上版）
```bash
mkdir -p /tmp/cf-deck-dist
cp -R <project-dir>/deck/final/ppt/* /tmp/cf-deck-dist/
wrangler pages deploy /tmp/cf-deck-dist --project-name <project-slug> --branch main --commit-dirty=true
rm -rf /tmp/cf-deck-dist
```
（使用 `.env` 的 `CLOUDFLARE_WORKERS_API_TOKEN` 與 `CLOUDFLARE_ACCOUNT_ID`，不走手動瀏覽器登入。）
