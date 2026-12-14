// ============================================================
//  產生「Our Moments」立體地圖用的圖層（台灣、日本…）
//  用法：npm run map   （只需要跑一次，結果會存進專案；新增地區後再跑一次）
//
//  - 下載 AWS Terrain Tiles（公開的全球高程資料，terrarium 格式）
//  - 依高度切成 7 層等高線（0、300、800…3200 公尺），每層一張透明背景的 WebP
//    網頁上把這幾層用 CSS 3D 疊起來，就是一座會隆起的紙模型地形
//  - 每層都帶一點山影（光從西北照過來），看起來比較有立體感
//  - 輸出：public/map/<地區>/layer-0.webp ~ layer-6.webp、src/data/maps.json（每個地區的範圍與尺寸）
//
//  新增地區：在 REGIONS 加一筆（範圍用經緯度），跑 npm run map，
//  再到 src/data/mountains.json 把地點的 region 填成同樣的 id
// ============================================================
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'

const REGIONS = [
  // 台灣本島 + 澎湖（不含金門、馬祖）；exclude：範圍裡不屬於台灣的陸地（福建沿海的小島）不畫
  {
    id: 'taiwan', name: '台灣', bounds: { west: 119.3, east: 122.1, south: 21.85, north: 25.35 }, zoom: 9, width: 830,
    exclude: [{ west: 119.3, east: 119.9, south: 24.6, north: 25.35 }],
  },
  // 日本本州中部：關西到關東
  { id: 'japan', name: '日本', bounds: { west: 132.2, east: 140.9, south: 33.0, north: 37.3 }, zoom: 8, width: 900 },
]
const LEVELS = [1, 300, 800, 1400, 2000, 2600, 3200] // 每一層的起始高度（公尺）
// 米白紙感配色：平地奶油米白 → 淡鼠尾草綠 → 網站主色深綠 → 山頂米白（跟喜帖同一組顏色）
const COLORS = ['#f3eee0', '#e3e7d2', '#cedbbd', '#b4c9a3', '#98b18a', '#7c9871', '#f5f1e6']
const CACHE = path.join(os.tmpdir(), 'terrarium-cache')
fs.mkdirSync(CACHE, { recursive: true })

const meta = {}
for (const region of REGIONS) {
  meta[region.id] = await makeRegion(region)
}
fs.mkdirSync('src/data', { recursive: true })
fs.writeFileSync('src/data/maps.json', JSON.stringify(meta, null, 2) + '\n')

async function makeRegion({ id, name, bounds: B, zoom: Z, width: W, exclude = [] }) {
  const outDir = path.join('public/map', id)
  fs.mkdirSync(outDir, { recursive: true })

  // ── 經緯度 ↔ 圖磚座標（Web Mercator）──
  const N = 2 ** Z
  const lon2x = (lon) => ((lon + 180) / 360) * N
  const lat2y = (lat) => {
    const r = (lat * Math.PI) / 180
    return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * N
  }

  // ── 下載並拼接圖磚成一張高程網格 ──
  const tx0 = Math.floor(lon2x(B.west))
  const tx1 = Math.floor(lon2x(B.east))
  const ty0 = Math.floor(lat2y(B.north))
  const ty1 = Math.floor(lat2y(B.south))
  const GW = (tx1 - tx0 + 1) * 256
  const GH = (ty1 - ty0 + 1) * 256
  const grid = new Float32Array(GW * GH)

  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const file = path.join(CACHE, `${Z}-${tx}-${ty}.png`)
      if (!fs.existsSync(file)) {
        const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${tx}/${ty}.png`
        const res = await fetch(url)
        if (!res.ok) throw new Error(`下載失敗 ${url}：${res.status}`)
        fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()))
      }
      const { data } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
          const i = (y * 256 + x) * 3
          grid[((ty - ty0) * 256 + y) * GW + (tx - tx0) * 256 + x] = data[i] * 256 + data[i + 1] + data[i + 2] / 256 - 32768
        }
      }
    }
  }

  // 雙線性取樣某個經緯度的高度
  function sample(lon, lat) {
    const gx = (lon2x(lon) - tx0) * 256 - 0.5
    const gy = (lat2y(lat) - ty0) * 256 - 0.5
    const x0 = Math.max(0, Math.min(GW - 2, Math.floor(gx)))
    const y0 = Math.max(0, Math.min(GH - 2, Math.floor(gy)))
    const fx = gx - x0
    const fy = gy - y0
    const a = grid[y0 * GW + x0], b = grid[y0 * GW + x0 + 1]
    const c = grid[(y0 + 1) * GW + x0], d = grid[(y0 + 1) * GW + x0 + 1]
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy
  }

  // ── 重新投影成等距經緯度網格（經度依緯度縮短，比例才正確）──
  const midLat = (B.south + B.north) / 2
  const kmW = (B.east - B.west) * 111.32 * Math.cos((midLat * Math.PI) / 180)
  const kmH = (B.north - B.south) * 110.57
  const H = Math.round((W * kmH) / kmW)
  const elev = new Float32Array(W * H)
  for (let y = 0; y < H; y++) {
    const lat = B.north - ((y + 0.5) / H) * (B.north - B.south)
    for (let x = 0; x < W; x++) {
      elev[y * W + x] = sample(B.west + ((x + 0.5) / W) * (B.east - B.west), lat)
    }
  }

  // 輕微模糊，等高線邊緣才會圓滑，不會鋸齒狀
  const smooth = blur(elev, W, H, 2)

  // 山影：用高度的斜率算出受光程度，光從西北、45 度角照下來
  const cellM = (kmW * 1000) / W
  const shade = new Float32Array(W * H)
  const L = { x: -0.5, y: -0.5, z: 0.707 }
  const ex = 2.2 // 誇大地形起伏，小地圖上才看得出山脈
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const dx = (elev[y * W + x + 1] - elev[y * W + x - 1]) / (2 * cellM)
      const dy = (elev[(y + 1) * W + x] - elev[(y - 1) * W + x]) / (2 * cellM)
      const nx = -dx * ex, ny = -dy * ex
      shade[y * W + x] = Math.max(0, (nx * L.x + ny * L.y + L.z) / Math.hypot(nx, ny, 1))
    }
  }

  // ── 陸地範圍：實心、不透明（海岸低地不再半透明）──
  // 被地圖邊界切到的小碎塊（例如只露出一半的澎湖）拿掉，大塊陸地（本州）保留
  const land = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) land[i] = smooth[i] > 0 ? 1 : 0
  removeEdgeFragments(land, W, H, W * H * 0.02)
  for (const e of exclude) {
    const x0 = Math.floor(((e.west - B.west) / (B.east - B.west)) * W)
    const x1 = Math.ceil(((e.east - B.west) / (B.east - B.west)) * W)
    const y0 = Math.floor(((B.north - e.north) / (B.north - B.south)) * H)
    const y1 = Math.ceil(((B.north - e.south) / (B.north - B.south)) * H)
    for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) land[y * W + x] = 0
  }

  // 海岸白邊：離海 2px 以內的陸地塗成米白，像紙模型剪下來的切邊
  const COAST = 2
  const coast = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!land[y * W + x]) continue
      search: for (let dy = -COAST; dy <= COAST; dy++) {
        for (let dx = -COAST; dx <= COAST; dx++) {
          const xx = x + dx, yy = y + dy
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue
          if (!land[yy * W + xx] && dx * dx + dy * dy <= COAST * COAST) { coast[y * W + x] = 1; break search }
        }
      }
    }
  }

  // ── 每一層輸出一張 RGBA ──
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const COAST_COLOR = hex('#fffcf3')
  for (const [li, level] of LEVELS.entries()) {
    const [r, g, b] = hex(COLORS[li])
    // 這一層的範圍（實心），邊緣只在像素上做 1px 抗鋸齒
    const mask = new Float32Array(W * H)
    for (let i = 0; i < W * H; i++) mask[i] = land[i] && (li === 0 || smooth[i] >= level) ? 1 : 0
    const alpha = blur(mask, W, H, 1)
    const px = Buffer.alloc(W * H * 4)
    for (let i = 0; i < W * H; i++) {
      if (alpha[i] <= 0.01) continue
      // 山影只加在有坡度的地方：平地剛好是 1，平原就是乾淨的一個顏色
      const s = Math.max(0.78, Math.min(1.12, 1 + (shade[i] - L.z) * 0.7))
      const [cr, cg, cb] = li === 0 && coast[i] ? COAST_COLOR : [r * s, g * s, b * s]
      px[i * 4] = Math.min(255, cr)
      px[i * 4 + 1] = Math.min(255, cg)
      px[i * 4 + 2] = Math.min(255, cb)
      // 陸地裡面完全不透明，只有最外圈 1px 半透明（抗鋸齒）
      px[i * 4 + 3] = Math.round(Math.min(1, alpha[i] * (mask[i] ? 1.6 : 1)) * 255)
    }
    await sharp(px, { raw: { width: W, height: H, channels: 4 } })
      .webp({ quality: 82, alphaQuality: 90 })
      .toFile(path.join(outDir, `layer-${li}.webp`))
  }

  const kb = LEVELS.reduce((s, _, i) => s + fs.statSync(path.join(outDir, `layer-${i}.webp`)).size, 0) / 1024
  console.log(`${name}：${W}×${H}，${LEVELS.length} 層，共 ${kb.toFixed(0)} KB`)
  return { name, bounds: B, width: W, height: H, levels: LEVELS, layers: LEVELS.map((_, i) => `map/${id}/layer-${i}.webp`) }
}

// 找出碰到地圖邊界、而且面積小於 maxArea 的陸地，整塊清掉
function removeEdgeFragments(land, W, H, maxArea) {
  const seen = new Uint8Array(W * H)
  for (let start = 0; start < W * H; start++) {
    if (!land[start] || seen[start]) continue
    const stack = [start]
    const cells = []
    let touchesEdge = false
    seen[start] = 1
    while (stack.length) {
      const i = stack.pop()
      cells.push(i)
      const x = i % W, y = (i / W) | 0
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) touchesEdge = true
      for (const j of [i - 1, i + 1, i - W, i + W]) {
        if (j < 0 || j >= W * H || seen[j] || !land[j]) continue
        if ((j === i - 1 && x === 0) || (j === i + 1 && x === W - 1)) continue
        seen[j] = 1
        stack.push(j)
      }
    }
    if (touchesEdge && cells.length < maxArea) for (const i of cells) land[i] = 0
  }
}

function blur(src, W, H, r) {
  const tmp = new Float32Array(W * H)
  const out = new Float32Array(W * H)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let s = 0, n = 0
      for (let k = -r; k <= r; k++) {
        const xx = x + k
        if (xx >= 0 && xx < W) { s += src[y * W + xx]; n++ }
      }
      tmp[y * W + x] = s / n
    }
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let s = 0, n = 0
      for (let k = -r; k <= r; k++) {
        const yy = y + k
        if (yy >= 0 && yy < H) { s += tmp[yy * W + x]; n++ }
      }
      out[y * W + x] = s / n
    }
  }
  return out
}
