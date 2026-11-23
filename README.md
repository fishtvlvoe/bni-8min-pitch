# BNI 8 分鐘專題簡報 Skill（`bni-8min-pitch`）

以老魚（余啟彰）實戰驗證的 **「破例感觀 × WWHA（Why / What / How / Action）」** 與五感大白話心法，透過 AI 一題一問訪談，把你的專業在 8 分鐘（12 頁）內轉成讓夥伴能「一句話轉介紹」的網頁滿版簡報與可編輯動畫 PPTX。

- **完整互動教學頁**：https://bni-8min-influence.pages.dev/tutorial.html
- **12 頁實戰簡報範例**：https://bni-8min-influence.pages.dev/

---

## 快速安裝（3 種方式任選 1 種）

### 方式 1：貼給 AI 工具一句話自動安裝（最簡單）
打開你的本機 AI 工具（Claude Code / Antigravity / Codex / Cursor），直接貼上：

```text
請幫我把 https://github.com/fishtvlvoe/bni-8min-pitch 安裝到我的本機 skills 目錄，接著啟用 bni-8min-pitch skill，用一題一問的方式幫我整理我的 BNI 8 分鐘專題簡報。
```

### 方式 2：終端機一行安裝
```bash
git clone https://github.com/fishtvlvoe/bni-8min-pitch.git ~/.claude/skills/bni-8min-pitch
```
（若使用 Codex / Cursor / Antigravity，改成對應 skills 目錄即可，例如 `~/.agents/skills/bni-8min-pitch`。）

### 方式 3：直接下載壓縮包
- 直接下載：https://bni-8min-influence.pages.dev/bni-8min-pitch-skill.zip
- 解壓後把 `bni-8min-pitch` 資料夾放進你的 AI 工具 `skills/` 目錄。

---

## 內含檔案

- `SKILL.md` — 強制對焦 GATE、五階段一題一問、12 頁 SSOT 與雙軌交付規則
- `references/framework-and-examples.md` — 破例感觀 × WWHA 方法論、五感名詞動詞、明喻暗喻與 5 歲小孩自他交換範例庫
- `references/deck-pipeline.md` — 簡報大師（Dashi PPT）＋ 網頁增強 ＋ 動畫 PPTX ＋ Cloudflare Pages 部署流程
- `scripts/inject-viewer-enhancements.mjs` — 網頁版 `A-/A+` 字級列、滿版置中與 12 頁縮圖總覽注入腳本
- `scripts/add-pptx-animations.py` — PPTX 原生淡入轉場與分組 On-Click 進場動畫腳本
