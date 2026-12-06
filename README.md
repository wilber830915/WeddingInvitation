# 電子喜帖 💐

Vue 3 + Vite 做的電子喜帖：開啟動畫、倒數計時、照片輪播、婚禮資訊＋地圖、線上 RSVP、背景音樂。

## 開發

```bash
npm install
npm run dev      # 開發伺服器（加了 --host，同 Wi-Fi 的手機也能用區網 IP 開）
npm run build    # 產出 dist/，整包丟到任何靜態網站空間就能用
npm run photos   # 把 Image/ 裡的原始照片轉成網頁用的 WebP（見下方）
```

## 改內容

**所有文字資料都在 `src/config.js`**：新人名字、日期、流程、地點、照片清單、RSVP 截止日。

- 照片：見下方「加照片」
- 音樂：放 `public/music/bgm.mp3`；沒有檔案時音樂按鈕會自動隱藏

## 加照片

1. 把原始照片（iPhone 的 HEIC、JPG、PNG 都可以）放進 `Image/`
2. 執行 `npm run photos`：會自動轉正、縮成長邊 1280px 的 WebP，存成 `public/photos/原檔名.webp`；已經轉過的會跳過
3. 到 `src/config.js` 的 `photos`（相簿，照順序播放）或 `introPhotos`（開場拼貼）加上檔名，不用寫副檔名

`Image/` 裡的原始照片只是素材，不會被打包進網站。

## 設定 RSVP（Google 試算表當資料庫）

1. 開一個新的 Google 試算表
2. 選單「擴充功能 → Apps Script」，把 `apps-script/Code.gs` 內容整個貼上，存檔
3. 右上「部署 → 新增部署作業」→ 類型選「網頁應用程式」
   - 執行身分：**我**
   - 誰可以存取：**所有人**
4. 授權後複製「網頁應用程式網址」（`https://script.google.com/macros/s/.../exec`）
5. 貼到 `src/config.js` 的 `rsvp.endpoint`

之後賓客的回覆會一列一列出現在試算表裡。
修改 Code.gs 之後要「部署 → 管理部署作業 → 編輯 → 版本選新版本」才會生效。

## 部署（免費）

- **Netlify**：到 app.netlify.com/drop 把 `dist/` 資料夾拖進去，就會拿到網址
- **GitHub Pages（自動）**：repo 的 Settings → Pages → Source 選「GitHub Actions」，之後每次推送到 `main` 都會自動打包發布（設定在 `.github/workflows/deploy.yml`，部署時不會下載 `Image/` 的原始照片）
