<!-- 從高空往下看的一整片雲（SVG）：地圖第一次出現時先蓋住整張地圖，
     MemoryMap.vue 的 partClouds() 再讓每一朵往外飄散，露出底下的地圖
     - 俯視的雲：中間幾團大的，四周一圈中的、最外圈小的，形狀每朵都不一樣（固定亂數產生）
     - 每一團：左上受光最白，往右下漸漸帶一點藍灰，團跟團交疊的地方就看得出蓬鬆的凹凸
     - 海面上的雲影：同樣的形狀、往右下偏移，放在所有雲的下面一層（影子落在海上，不會蓋到別朵雲）
     - .cloud 的 data-dx / data-dy：散開時往哪個方向飄（從畫面中心往外） -->
<script setup>
// 固定的亂數（每次重新整理雲的形狀都一樣）
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// 一朵雲（viewBox 0~400，中心 200,200）；ex / ey：橫向、縱向拉長多少
// - base：雲的底，幾團大圓撐出整體形狀，塗平平的白
// - puffs：外圈一圈小雲團（花椰菜的邊）+ 表面上散布的小凸起，每團左上亮、右下帶藍灰
function makeCloud(seed, ex, ey) {
  const r = rng(seed)
  const at = (a, d, rad) => [200 + Math.cos(a) * d * ex, 200 + Math.sin(a) * d * ey, rad]
  const ring = (n, dist, min, max) =>
    Array.from({ length: n }, (_, i) => at((i / n) * Math.PI * 2 + r() * 0.5, dist * (0.85 + r() * 0.3), min + r() * (max - min)))
  const base = [...ring(6, 60, 70, 90), at(0, 0, 90)]
  const rim = ring(22, 140, 20, 34)
  // 表面的小凸起：在雲裡面隨機撒，由上往下畫（下面的蓋住上面的，凸起的右下陰影才看得到）
  const bumps = Array.from({ length: 26 }, () => at(r() * Math.PI * 2, Math.sqrt(r()) * 115, 18 + r() * 26))
  bumps.sort((a, b) => a[1] - b[1])
  return { base, puffs: [...rim, ...bumps], all: [...base, ...rim] }
}

// 每朵雲：中心點（%）、寬度（相對整片天空的寬度 %）、形狀
const CLOUDS = [
  [16, 8, 70, 1, 1, 0.8],
  [82, 6, 74, 2, 0.9, 0.85],
  [50, 26, 70, 3, 1, 0.75],
  [10, 44, 74, 4, 0.85, 0.9],
  [88, 42, 70, 5, 1, 0.8],
  [48, 60, 72, 6, 0.95, 0.85],
  [16, 80, 74, 7, 1, 0.8],
  [84, 80, 72, 8, 0.9, 0.9],
  [50, 96, 72, 9, 1, 0.75],
  // 平板、桌機畫面比較寬，多幾朵補在中間的空隙
  [33, 12, 66, 10, 1, 0.8, true],
  [67, 18, 66, 11, 0.9, 0.85, true],
  [30, 52, 68, 12, 1, 0.8, true],
  [70, 58, 66, 13, 0.95, 0.85, true],
  [33, 90, 66, 14, 1, 0.8, true],
  [67, 92, 66, 15, 0.9, 0.85, true],
].map(([cx, cy, w, seed, ex, ey, wide]) => {
  const len = Math.hypot(cx - 50, cy - 50) || 1
  return { cx, cy, w, wide, dx: (cx - 50) / len, dy: (cy - 50) / len, ...makeCloud(seed, ex, ey) }
})
</script>

<template>
  <div class="sky" aria-hidden="true">
    <!-- 共用：雲團的漸層、雲的棉花邊、雲影的模糊 -->
    <svg width="0" height="0" class="defs">
      <radialGradient id="cloud-puff" cx="0.4" cy="0.36" r="0.7">
        <stop offset="0" stop-color="#ffffff" />
        <stop offset="0.62" stop-color="#fdfeff" />
        <stop offset="0.86" stop-color="#eaf0f7" />
        <stop offset="1" stop-color="#d3dfec" />
      </radialGradient>
      <filter id="cloud-fluff" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="3" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="5" xChannelSelector="R" yChannelSelector="G" result="fluff" />
        <feGaussianBlur in="fluff" stdDeviation="0.8" />
      </filter>
      <filter id="cloud-shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="7" />
      </filter>
    </svg>

    <!-- 海面上的雲影（在所有雲的下面） -->
    <svg
      v-for="(c, i) in CLOUDS"
      :key="'s' + i"
      class="cloud-shadow"
      :class="{ wide: c.wide }"
      viewBox="0 0 400 400"
      :data-dx="c.dx"
      :data-dy="c.dy"
      :style="{ '--cx': c.cx, '--cy': c.cy, '--w': c.w }"
    >
      <g filter="url(#cloud-shadow)">
        <circle v-for="(p, k) in c.all" :key="k" :cx="p[0]" :cy="p[1]" :r="p[2]" />
      </g>
    </svg>

    <!-- 雲 -->
    <svg
      v-for="(c, i) in CLOUDS"
      :key="'c' + i"
      class="cloud"
      :class="{ wide: c.wide }"
      viewBox="0 0 400 400"
      :data-dx="c.dx"
      :data-dy="c.dy"
      :style="{ '--cx': c.cx, '--cy': c.cy, '--w': c.w }"
    >
      <g filter="url(#cloud-fluff)">
        <circle v-for="(p, k) in c.base" :key="'b' + k" :cx="p[0]" :cy="p[1]" :r="p[2]" fill="#fbfdff" />
        <circle v-for="(p, k) in c.puffs" :key="k" :cx="p[0]" :cy="p[1]" :r="p[2]" fill="url(#cloud-puff)" />
      </g>
    </svg>
  </div>
</template>

<style scoped>
/* 蓋在地圖上面的整片天空；上下邊緣淡掉，跟頁面接起來 */
.sky {
  --k: 1.15; /* 雲的大小倍率：手機畫面窄，雲要大一點才蓋得滿 */
  position: absolute;
  inset: 0;
  z-index: 5;
  overflow: hidden;
  pointer-events: none;
  -webkit-mask-image: linear-gradient(to bottom, transparent, #000 8%, #000 92%, transparent);
  mask-image: linear-gradient(to bottom, transparent, #000 8%, #000 92%, transparent);
}
@media (min-width: 768px) {
  .sky { --k: 0.72; }
}
@media (min-width: 1200px) {
  .sky { --k: 0.52; }
}
.defs { position: absolute; }
/* 手機只用前 9 朵 */
.wide { display: none; }
@media (min-width: 768px) {
  .wide { display: block; }
}
.cloud,
.cloud-shadow {
  /* 中心點放在 (--cx, --cy)；寬高一樣，margin 的 % 是照天空的寬度算 */
  position: absolute;
  left: calc(var(--cx) * 1%);
  top: calc(var(--cy) * 1%);
  width: calc(var(--w) * var(--k) * 1%);
  height: auto;
  aspect-ratio: 1;
  margin: calc(var(--w) * var(--k) * -0.5%) 0 0 calc(var(--w) * var(--k) * -0.5%);
  overflow: visible;
  will-change: transform, opacity;
}
/* 雲影：同樣的形狀往右下偏移（太陽在左上方），深一點的藍 */
.cloud-shadow {
  translate: 9% 14%;
  opacity: 0.3;
}
.cloud-shadow circle { fill: #2f5f8a; }
</style>
