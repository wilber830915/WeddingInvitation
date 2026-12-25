<!--
  水彩雙層蝴蝶結 + 十字綁帶（參考 bow-drag.svg 的畫法和動作）
  - 每個部位是一張水彩圖（public/cover/bow-*.webp）：四個圈 UL / LL / LR / UR、兩條尾巴 TL / TR、結 knot、
    直的綁帶 V、橫的綁帶 H
  - 尾巴和綁帶切成很多細條，每一條各自變形，布才能被拉長、起波浪
  - draw(p)：p = 0（綁好）→ 1（完全解開），由 CoverScreen 依拖曳或自動播放的進度呼叫
      0.02–0.37  左上、右下的圈被抽進結裡
      0.24–0.60  左下、右上的圈被抽進結裡
      0 – 0.735  尾巴先被往下拉長、往中間收，再被收回結裡，0.70–0.765 淡掉
      0.60–0.70  結膨起來、淡掉（到這裡蝴蝶結就完全解開了）
      0.775–0.935 直的綁帶往上抽走；0.845–1 橫的綁帶往左抽走（抽的時候起波浪）
  - 整個 SVG 蓋滿封面；viewBox 依畫面大小換算，讓結剛好在 (50%, --bow-y)，綁帶延伸到畫面外
-->
<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

const props = defineProps({
  bowY: { type: Number, default: 0.56 }, // 結在畫面高度的哪裡（0~1）
})

const NS = 'http://www.w3.org/2000/svg'
const KEYS = ['UL', 'LL', 'LR', 'UR', 'TL', 'TR', 'knot', 'V', 'H']
const ART = Object.fromEntries(KEYS.map((k) => [k, `cover/bow-${k}.webp`]))
// 每張圖在「畫作座標」裡的位置 [x, y, 寬, 高]
const BOX = {
  UL: [8, 150, 624, 406], LL: [-8, 470, 660, 504], LR: [792, 220, 640, 478], UR: [700, -10, 534, 526],
  TL: [-4, 638, 748, 858], TR: [768, 614, 712, 732], knot: [596, 448, 236, 256],
}
// 畫作以這個比例放進 SVG；K = 結在畫作座標的位置；KS = 結在 SVG 座標的位置
const Z = 0.43
const OX = 107
const OY = 82
const K = [714, 575]
const KS = [OX + K[0] * Z, OY + K[1] * Z]
const BOW_W = 613 // 整個蝴蝶結在 SVG 座標裡的寬度（用來換算大小）
const BAND = 140 // 綁帶寬度（SVG 座標）

// ── 小工具 ──
const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
const sm = (a, b, p) => { const x = cl((p - a) / (b - a)); return x * x * (3 - 2 * x) }
const mix = (a, b, p) => 0.45 * cl((p - a) / (b - a)) + 0.55 * sm(a, b, p)
const run = (a, b, p) => { const x = cl((p - a) / (b - a)); return x * x * (1.7 - 0.7 * x) }
function mk(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag)
  for (const k in attrs) e.setAttribute(k, attrs[k])
  parent.appendChild(e)
  return e
}
const show = (e, v) => (e.style.display = v ? '' : 'none')
const M = (e, a) => e.setAttribute('transform', `matrix(${a.map((x) => x.toFixed(4)).join(' ')})`)

const svg = ref(null)
let G = {}
let defs = null
let art = null
let gT = {}
let tl = {}
let LP = []
let kn = null
let bands = null // { V, H, gV, up, left }：依畫面大小建立
let cur = 0

function pic(k, box, parent) {
  const b = box || BOX[k]
  return mk('image', { href: ART[k], x: b[0], y: b[1], width: b[2], height: b[3], preserveAspectRatio: 'none' }, parent)
}
// 把一張圖切成 n 條細條（每條用 clipPath 裁出來），每條可以各自變形
function sliced(k, box, parent, n, vert, pow = 1) {
  const b = box
  const id = `bow-${k}`
  defs.querySelector(`#${id}`)?.remove()
  const im = pic(k, b, defs)
  im.id = id
  const out = []
  for (let i = 0; i < n; i++) {
    const a = Math.pow(i / n, pow)
    const c = Math.pow((i + 1) / n, pow)
    const s = (vert ? b[1] : b[0]) + a * (vert ? b[3] : b[2])
    const t = (vert ? b[1] : b[0]) + c * (vert ? b[3] : b[2])
    const pad = i < n - 1 ? 1.6 : 0 // 每條多蓋一點點，條跟條之間不會露縫
    defs.querySelector(`#${id}${i}`)?.remove()
    const cp = mk('clipPath', { id: id + i }, defs)
    mk('rect', vert ? { x: b[0] - 2, y: s, width: b[2] + 4, height: t - s + pad } : { x: s, y: b[1] - 2, width: t - s + pad, height: b[3] + 4 }, cp)
    const g = mk('g', {}, parent)
    mk('use', { href: `#${id}`, 'clip-path': `url(#${id}${i})` }, g)
    out.push({ g, s, t })
  }
  return out
}

// ── 尾巴：被往下拉長、往中間收，最後收回結裡 ──
const MID = {
  L: [[630, 665], [750, 600], [900, 480], [1050, 400], [1160, 365], [1300, 430], [1500, 370]],
  R: [[610, 820], [750, 1060], [850, 1130], [1000, 1140], [1150, 1190], [1350, 1325]],
}
function tail(k, p) {
  const sg = k === 'L' ? 1 : -1
  const a = mix(0, 0.6, p)
  const e = sm(0.615, 0.735, p)
  const op = 1 - sm(0.7, 0.765, p)
  const b = BOX[`T${k}`]
  show(gT[k], op > 0.01)
  if (op <= 0.01) return
  gT[k].style.opacity = op
  const w = (y) => cl((y - b[1] - 20) / (b[3] - 20))
  const gy = (y) => y + 1500 * a * Math.pow(w(y), 1.5)
  let c = 1 + (0.5 - 1) * a
  c += (0.36 - c) * e
  const mid0 = (y) => {
    const q = MID[k]
    let i = 1
    while (i < q.length - 1 && y > q[i][0]) i++
    return q[i - 1][1] + ((q[i][1] - q[i - 1][1]) * (y - q[i - 1][0])) / (q[i][0] - q[i - 1][0])
  }
  const mid = (y) => { let z = 0; for (let j = -3; j <= 3; j++) z += mid0(y + j * 26); return z / 7 }
  const gx = (y) => {
    const m = mid(y)
    const u = w(y)
    const T = K[0] - sg * (46 + 70 * u) * (1 - e)
    return m + (T - m) * Math.max(cl(a * 1.05) * cl(0.25 + u * 3), e) - c * m
  }
  tl[k].forEach((o) => {
    const y0 = gy(o.s)
    const y1 = gy(o.t)
    const x0 = gx(o.s)
    const x1 = gx(o.t)
    const d = (y1 - y0) / (o.t - o.s)
    const h = (x1 - x0) / (o.t - o.s)
    M(o.g, [c, 0, h, d, x0 - h * o.s, y0 - d * o.s])
  })
}
// 綁帶被抽走：整條移動，同時沿著長度起波浪
function strip(sl, vert, move, act) {
  const r = (l) => act * (8 * Math.sin(l * 0.0115 + move * 0.022) + 4 * Math.sin(l * 0.023 + move * 0.014))
  sl.forEach((o) => {
    const a = r(o.s)
    const b = r(o.t)
    const h = (b - a) / (o.t - o.s)
    M(o.g, vert ? [1, 0, h, 1, a - h * o.s, -move] : [1, h, 0, 1, -move, a - h * o.s])
  })
}

function draw(p) {
  cur = p = cl(p)
  if (!kn) return
  // 四個圈：沿著圈的方向縮短、寬度幾乎不變，一邊縮一邊轉，最後藏進結底下
  LP.forEach((o) => {
    const s = 1 - (o.b ? mix(0.02, 0.37, p) : mix(0.24, 0.6, p))
    const v = s > 0.07
    show(o.e, v)
    if (!v) return
    const k = Math.pow(s, 0.5) * (0.45 + 0.55 * cl(s / 0.35))
    const t = (o.r * (1 - s) * Math.PI) / 180
    const c = Math.cos(t)
    let n = Math.sin(t)
    const u = o.a
    const A = u[0] * u[0] * s + u[1] * u[1] * k
    const B = u[0] * u[1] * (s - k)
    const D = u[1] * u[1] * s + u[0] * u[0] * k
    if (u[0] < 0) n = -n
    if (o.r < 0) n = -n * -1
    const m = [c * A - n * B, n * A + c * B, c * B - n * D, n * B + c * D]
    const q = [o.n[0] + (K[0] - o.n[0]) * 0.55 * (1 - s), o.n[1] + (K[1] - o.n[1]) * 0.55 * (1 - s)]
    M(o.e, m.concat([q[0] - m[0] * o.n[0] - m[2] * o.n[1], q[1] - m[1] * o.n[0] - m[3] * o.n[1]]))
  })
  tail('L', p)
  tail('R', p)
  // 結：膨起來、往下一點、淡掉
  const k = sm(0.6, 0.7, p)
  const ko = 1 - sm(0.625, 0.7, p)
  const sx = 1 + 0.28 * k
  const sy = 1 + 0.1 * k
  show(kn, ko > 0.01)
  kn.style.opacity = ko
  M(kn, [sx, 0, 0, sy, K[0] * (1 - sx), K[1] * (1 - sy) + 20 * k])
  // 綁帶：直的先往上抽走，接著橫的往左抽走
  if (bands) {
    const up = bands.up * run(0.775, 0.935, p)
    const lf = bands.left * run(0.845, 1, p)
    strip(bands.V, true, up, sm(0.765, 0.82, p))
    strip(bands.H, false, lf, sm(0.835, 0.885, p))
    show(bands.gV, up < bands.up - 2)
    show(G.bands, p < 1)
  }
}

// ── 依畫面大小：算 viewBox（結對準 (50%, bowY)），把綁帶延伸到畫面外 ──
let lastW = 0
let lastH = 0
function layout() {
  const el = svg.value
  const W = el.clientWidth
  const H = el.clientHeight
  if (!W || !H) return
  // 寬度變了，或高度變很多（手機網址列伸縮的小變化不重算）才重新排
  if (W === lastW && Math.abs(H - lastH) < 120) return
  lastW = W
  lastH = H
  const bowPx = Math.min(W * 0.9, 420, H * 0.62) // 蝴蝶結的寬度（px）
  const s = bowPx / BOW_W // 1 個 SVG 單位 = 幾 px
  const vw = W / s
  const vh = H / s
  const x0 = KS[0] - vw / 2
  const y0 = KS[1] - vh * props.bowY
  el.setAttribute('viewBox', `${x0.toFixed(2)} ${y0.toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}`)

  // 綁帶：兩端都伸出畫面外（末端的燕尾一開始看不到，抽走時才從畫面邊緣出去）
  // 圖是照固定長度畫的，拉長後末端燕尾也跟著變深，所以畫面越大，伸出去的長度也要越多
  const mV = 60 + vh * 0.1
  const mH = 60 + vw * 0.1
  const boxV = [KS[0] - BAND / 2, y0 - mV, BAND, vh + mV * 2]
  const boxH = [x0 - mH, KS[1] - BAND / 2 - 9, vw + mH * 2, BAND]
  G.bands.replaceChildren()
  const H_ = sliced('H', boxH, G.bands, Math.max(24, Math.round(boxH[2] / 34)), false)
  const gV = mk('g', {}, G.bands)
  const V = sliced('V', boxV, gV, Math.max(24, Math.round(boxV[3] / 34)), true)
  // 抽走的距離：整條的末端都要離開畫面
  bands = { V, H: H_, gV, up: boxV[1] + boxV[3] - y0 + 20, left: boxH[0] + boxH[2] - x0 + 20 }
  draw(cur)
}

// 所有圖片都載好、解碼完（封面才不會一塊一塊跳出來）
const ready = Promise.all(
  KEYS.map((k) => {
    const img = new Image()
    img.src = ART[k]
    return img.decode().catch(() => {})
  }),
)

let ro = null
onMounted(() => {
  const el = svg.value
  defs = el.querySelector('defs')
  G = { bands: el.querySelector('[data-g=bands]'), bow: el.querySelector('[data-g=bow]') }
  art = mk('g', { transform: `translate(${OX} ${OY}) scale(${Z})` }, G.bow)
  gT = { L: mk('g', {}, art), R: mk('g', {}, art) }
  tl = { L: sliced('TL', BOX.TL, gT.L, 32, true, 1.35), R: sliced('TR', BOX.TR, gT.R, 32, true, 1.35) }
  // 每個圈：圈根（接在結上的地方）、往外的方向、被抽進去時轉多少度、先抽(1)還是後抽(0)
  LP = [
    { k: 'UL', n: [628, 508], a: [-1, -0.45], r: -14, b: 1 },
    { k: 'LL', n: [640, 592], a: [-1, 0.16], r: 10, b: 0 },
    { k: 'LR', n: [812, 566], a: [1, -0.1], r: 10, b: 1 },
    { k: 'UR', n: [784, 474], a: [0.52, -0.85], r: 26, b: 0 },
  ]
  LP.forEach((o) => {
    o.e = pic(o.k, null, art)
    const h = Math.hypot(o.a[0], o.a[1])
    o.a = [o.a[0] / h, o.a[1] / h]
  })
  kn = pic('knot', null, art)
  layout()
  ro = new ResizeObserver(layout)
  ro.observe(el)
})
onBeforeUnmount(() => ro?.disconnect())

defineExpose({ draw, ready, progress: () => cur })
</script>

<template>
  <svg ref="svg" class="wbow" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <filter id="bow-shadow" x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx="0" dy="6" stdDeviation="9" flood-color="#516aa2" flood-opacity=".28" />
      </filter>
    </defs>
    <g stroke="#6283bd" stroke-width=".9" stroke-linejoin="round">
      <g data-g="bands" filter="url(#bow-shadow)" />
      <g data-g="bow" filter="url(#bow-shadow)" />
    </g>
  </svg>
</template>

<style scoped>
.wbow {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}
</style>
