// ============================================================
//  把白底的繡球花圖，做成封面用的「透明背景」小圖
//  用法：node scripts/make-cover-decor.mjs
//
//  - 讀 public/decor/ 的白底原圖（1600px），輸出到 public/decor/cover/（寬 900px、透明背景 WebP）
//  - 原圖保留：HeroSection 和 footer 還在用
//  - 去背方法：「白色轉透明」（跟 GIMP 的 Color to Alpha 一樣），不是用門檻值把白色切掉
//    每個像素離白色越遠就越不透明，顏色再反推回來，疊在白底上會跟原圖一模一樣：
//      alpha = 三個色版裡「離白色最遠」的那個距離
//      顏色  = 255 - (255 - 原色) / alpha
//    所以淡色花瓣、半透明的邊緣都會留下來（變成半透明），也不會有白邊；
//    效果跟原本的 mix-blend-mode: multiply 幾乎一樣，但不用每格做混合運算
//  - 原圖白底有一點點壓縮雜訊，alpha 很小的像素直接歸零，背景才會乾淨
// ============================================================
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const SRC = 'public/decor'
const OUT = 'public/decor/cover'
const WIDTH = 900 // 封面上最大顯示 440px 寬，手機 3 倍螢幕約 840px，900 就夠
const FLOOR = 6 // alpha 小於這個（0~255）就當成背景

fs.mkdirSync(OUT, { recursive: true })

for (const name of ['hydrangea-white-purple', 'hydrangea']) {
  const { data, info } = await sharp(path.join(SRC, name + '.webp')).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const rgba = Buffer.alloc(info.width * info.height * 4)
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const a = Math.max(255 - r, 255 - g, 255 - b)
    if (a < FLOOR) continue // 全透明（Buffer 預設就是 0）
    const k = 255 / a
    rgba[j] = Math.round(255 - (255 - r) * k)
    rgba[j + 1] = Math.round(255 - (255 - g) * k)
    rgba[j + 2] = Math.round(255 - (255 - b) * k)
    rgba[j + 3] = a
  }
  const out = path.join(OUT, name + '.webp')
  await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } })
    .resize({ width: WIDTH }) // sharp 縮圖時會先乘上 alpha 再縮，邊緣不會出現白邊或黑邊
    .webp({ quality: 82, alphaQuality: 90 })
    .toFile(out)
  console.log(`✓ ${out}（${Math.round(fs.statSync(out).size / 1024)} KB）`)
}
