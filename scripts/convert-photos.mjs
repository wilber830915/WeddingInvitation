// ============================================================
//  把原始照片轉成網頁用的照片
//  用法：npm run photos
//
//  - 讀取 Image/ 裡的照片（HEIC、JPG、PNG 都可以，影片會略過）
//  - 依照片裡記錄的方向自動轉正
//  - 縮成長邊 1280px、轉成 WebP，存到 public/photos/，檔名沿用原檔名
//    例如 Image/IMG_0295.HEIC → public/photos/IMG_0295.webp
//  - 已經轉過、而且原檔沒改過的照片會跳過，所以重跑很快
//
//  也可以指定其他資料夾：npm run photos -- 來源資料夾 輸出資料夾
// ============================================================
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import heicConvert from 'heic-convert'

const [srcDir = 'Image', outDir = 'public/photos'] = process.argv.slice(2)
const MAX = 1280 // 長邊像素：手機高解析度螢幕看也夠清楚
const QUALITY = 75 // WebP 品質

if (!fs.existsSync(srcDir)) {
  console.error(`找不到來源資料夾：${srcDir}`)
  process.exit(1)
}
fs.mkdirSync(outDir, { recursive: true })

const files = fs.readdirSync(srcDir).filter((f) => /\.(heic|heif|jpe?g|png)$/i.test(f)).sort()
let made = 0
let skipped = 0
let totalKB = 0

for (const file of files) {
  const src = path.join(srcDir, file)
  const out = path.join(outDir, path.parse(file).name + '.webp')

  if (fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(src).mtimeMs) {
    skipped++
    totalKB += fs.statSync(out).size / 1024
    continue
  }

  let input = fs.readFileSync(src)
  // sharp 不支援 HEIC，先用 heic-convert 轉成 JPEG
  if (/\.hei[cf]$/i.test(file)) {
    input = Buffer.from(await heicConvert({ buffer: input, format: 'JPEG', quality: 0.92 }))
  }
  await sharp(input)
    .rotate() // 依 EXIF 轉正
    .resize({ width: MAX, height: MAX, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: QUALITY })
    .toFile(out)

  const kb = fs.statSync(out).size / 1024
  totalKB += kb
  made++
  console.log(`✓ ${file} → ${path.basename(out)}（${Math.round(kb)} KB）`)
}

console.log(`\n完成：新轉 ${made} 張、略過 ${skipped} 張，共 ${(totalKB / 1024).toFixed(1)} MB`)
console.log('記得到 src/config.js 的 photos / introPhotos 加上新照片的檔名')
