<!-- 從高空往下看的「一層」雲（SVG）：地圖第一次出現時，整片白雲蓋滿海圖面板，
     MemoryMap.vue 的 partClouds() 用 draw(p) 讓雲散開（p：0 → 1，約 3.6 秒）
     - 以正中央為中心，整片雲裂成 5 朵（每朵是一塊扇形，角度大小不一），各自往自己的方向飄出畫面，
       每朵出發的時間、飄的距離都不太一樣，不會一起整齊地動；中間先露出海面
     - 雲的邊緣：大小不一的圓弧花邊，加上不規則的起伏（固定亂數，每次重整都一樣）
     - 全部是同一層、同一個顏色：還沒散開、互相重疊的地方看不到接縫，雲跟雲之間沒有陰影
     - 海面上的雲影：同樣的形狀往右下偏移、模糊，放在地圖下面（只落在海上，不會蓋到島）
     - 雲朝右下的裂邊：很淡的藍色內陰影（散開後才出現，重疊時不會變成接縫） -->
<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

const CLOUD = '#FBFCFF'
const SHADOW = '#0B45A8'
const RIM = '#B4C9EE'
const RIM_STEPS = 8

// 5 朵雲的裂縫角度（度，0 = 往右、順時針）：間隔不平均，看起來比較自然
const CRACKS = [-104, -38, 40, 104, 170]
// 每朵：多晚出發（0~1 的時間比例）、飄多遠（倍率）
const DRIFT = [
  [0.02, 1.08],
  [0.1, 1],
  [0, 1.14],
  [0.07, 1.04],
  [0.04, 1.1],
]

// 固定的亂數
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const el = ref(null)
const W = ref(0)
const H = ref(0)
const S = ref(0) // 畫面短邊
const pieces = ref([]) // { d, rim, dir }：形狀以畫面中心為原點，飄動只改 transform
const moves = ref([]) // 每朵目前的位移 [x, y]、內陰影的透明度

let geo = null
let p = 0
const f = (x) => x.toFixed(1)

// 沿著一條射線（從中心往外）的花邊：一段一段的圓弧，長短不一、鼓起的程度不一，再加上低頻的起伏
// side：+1 = 往射線的「逆時針」那側鼓（扇形的起始邊）、-1 = 往順時針那側鼓（扇形的結束邊）
function rayEdge(r, a, side, from, to, s, amp, ov, reverse) {
  const u = [Math.cos(a), Math.sin(a)]
  const n = side > 0 ? [u[1], -u[0]] : [-u[1], u[0]] // 指向扇形外面（裂縫那邊）
  const rs = []
  const bulge = []
  for (let x = from; x < to; x += s * (0.03 + 0.19 * r() ** 2)) {
    rs.push(x)
    bulge.push(0.2 + r() * 0.28)
  }
  rs.push(to)
  const k1 = 3 + r() * 3
  const k2 = 9 + r() * 6
  const f1 = r() * 6.28
  const f2 = r() * 6.28
  let pts = rs.map((x) => {
    const o = ov + amp * (0.65 * Math.sin((x / s) * k1 + f1) + 0.35 * Math.sin((x / s) * k2 + f2))
    return [x * u[0] + o * n[0], x * u[1] + o * n[1]]
  })
  if (reverse) {
    pts = pts.reverse()
    bulge.reverse()
  }
  // 圓弧都往「前進方向的左邊」鼓（sweep = 1）：起始邊由內往外走、結束邊由外往內走，左邊剛好都是扇形外面
  let d = ''
  pts.forEach((pt, i) => {
    if (i === 0) return (d += `${f(pt[0])} ${f(pt[1])}`)
    const prev = pts[i - 1]
    const c = Math.hypot(pt[0] - prev[0], pt[1] - prev[1])
    const hh = bulge[i - 1] * c
    const rad = (c * c) / 4 / (2 * hh) + hh / 2
    d += `A${f(rad)} ${f(rad)} 0 0 1 ${f(pt[0])} ${f(pt[1])}`
  })
  return { d, n }
}

function layout() {
  const w = el.value?.clientWidth
  const h = el.value?.clientHeight
  if (!w || !h) return
  const L = Math.hypot(w, h)
  const s = Math.min(w, h)
  const amp = s * 0.022
  const ov = amp + s * 0.015 // 還沒散開時，相鄰兩朵互相重疊多少（確保一開始完全蓋滿）
  const far = L * 0.75 // 扇形往外畫到畫面外
  const back = s * 0.06 // 扇形的尖端往中心後面多畫一點，中心才不會有洞
  const r = rng(7)
  const rad = (deg) => (deg * Math.PI) / 180
  const sun = [Math.SQRT1_2, Math.SQRT1_2] // 朝右下

  pieces.value = CRACKS.map((a0d, k) => {
    const a1d = CRACKS[(k + 1) % CRACKS.length] + (k === CRACKS.length - 1 ? 360 : 0)
    const a0 = rad(a0d)
    const a1 = rad(a1d)
    const mid = (a0 + a1) / 2
    const start = rayEdge(r, a0, 1, -back, far, s, amp, ov, false)
    const end = rayEdge(r, a1, -1, -back, far, s, amp, ov, true)
    // 外圈：在畫面外，用直線接起來就好
    const outer = [a0 + 0.02, mid, a1 - 0.02].map((a) => {
      const rr = far / Math.cos(Math.min(0.9, (a1 - a0) / 2)) + s * 0.2
      return `L${f(Math.cos(a) * rr)} ${f(Math.sin(a) * rr)}`
    })
    const d = `M${start.d}${outer.join('')}L${end.d}Z`
    // 朝右下的裂邊才畫內陰影
    const rims = []
    if (start.n[0] * sun[0] + start.n[1] * sun[1] > 0.2) rims.push(`M${start.d}`)
    if (end.n[0] * sun[0] + end.n[1] * sun[1] > 0.2) rims.push(`M${end.d}`)
    return { d, rim: rims.join(''), dir: [Math.cos(mid), Math.sin(mid)] }
  })

  W.value = w
  H.value = h
  S.value = s
  // 飄到最遠時，雲（連同花邊、雲影和模糊）都要完全離開畫面
  geo = { w, h, s, ov, dEnd: L / 2 + s * 0.55 }
  draw(p)
}

function draw(t) {
  p = t
  if (!geo) return
  const { w, h, s, ov, dEnd } = geo
  moves.value = pieces.value.map((pc, k) => {
    const [delay, far] = DRIFT[k]
    const q = Math.min(1, Math.max(0, (t - delay) / (1 - delay)))
    const dist = dEnd * far * q ** 1.6 // 先慢慢裂開，越飄越快
    return {
      tr: `translate(${f(w / 2 + pc.dir[0] * dist)} ${f(h / 2 + pc.dir[1] * dist)})`,
      rimA: Math.min(1, Math.max(0, (dist - ov * 2) / (s * 0.06))).toFixed(2),
    }
  })
}

let ro
onMounted(() => {
  layout()
  ro = new ResizeObserver(layout)
  ro.observe(el.value)
})
onBeforeUnmount(() => ro?.disconnect())

defineExpose({ draw })
</script>

<template>
  <!-- 海面上的雲影：在地圖下面，只會落在海上 -->
  <svg
    class="cloud-shadow"
    :viewBox="`0 0 ${W || 1} ${H || 1}`"
    :style="{ filter: `blur(${f(S * 0.025)}px)` }"
    aria-hidden="true"
  >
    <g :transform="`translate(${f(S * 0.0636)} ${f(S * 0.0636)})`" :fill="SHADOW">
      <path v-for="(pc, k) in pieces" :key="k" :d="pc.d" :transform="moves[k]?.tr" />
    </g>
  </svg>

  <!-- 雲：一層、同一個顏色 -->
  <svg ref="el" class="clouds" :viewBox="`0 0 ${W || 1} ${H || 1}`" aria-hidden="true">
    <defs>
      <clipPath v-for="(pc, k) in pieces" :id="`cloud-clip-${k}`" :key="k"><path :d="pc.d" /></clipPath>
    </defs>
    <g v-for="(pc, k) in pieces" :key="k" :transform="moves[k]?.tr">
      <path :d="pc.d" :fill="CLOUD" />
      <!-- 內陰影：一圈比一圈細、疊起來，越靠邊越濃（像模糊過，但不用濾鏡，省效能） -->
      <g
        v-if="pc.rim"
        :clip-path="`url(#cloud-clip-${k})`"
        :opacity="moves[k]?.rimA"
        fill="none"
        :stroke="RIM"
        stroke-linejoin="round"
      >
        <path v-for="i in RIM_STEPS" :key="i" :d="pc.rim" :stroke-width="S * 0.08 * (1 - (i - 1) / RIM_STEPS)" stroke-opacity="0.055" />
      </g>
    </g>
  </svg>
</template>

<style scoped>
.clouds,
.cloud-shadow {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  /* 裁在海圖面板的圓角裡（--sea-clip 在 MemoryMap 的 .stage） */
  clip-path: var(--sea-clip);
}
/* 雲蓋在地圖上面 */
.clouds { z-index: 5; }
/* 雲影：在海面那一層，地圖會蓋在它上面 */
.cloud-shadow {
  z-index: -1;
  opacity: 0.6;
}
</style>
