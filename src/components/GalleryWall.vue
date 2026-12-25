<!-- 桌機版照片牆：
     - 4 欄錯落排列，捲動時每一欄以不同速度移動（視差）
     - 每張照片捲進畫面時，遮罩由下往上揭開、照片從放大縮回
     - 點照片打開大圖（PhotoLightbox） -->
<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import config from '../config.js'
import { reducedMotion } from '../device.js'
import PhotoLightbox from './PhotoLightbox.vue'

gsap.registerPlugin(ScrollTrigger)

const COLS = 4
// 每一欄捲動時的位移量（px）：正負交錯，看起來像有前後景深
const DRIFT = [-70, 50, -110, 30]
// 照片框的比例輪流變化，牆面才不會太整齊；需要整張顯示的照片固定 4:5 + contain
const RATIOS = ['4/5', '1/1', '3/4', '4/5', '2/3', '1/1', '3/4']

const photos = config.photos.map((p, i) => ({ ...p, i, r: p.fit === 'contain' ? '4/5' : RATIOS[i % RATIOS.length] }))
// 依序把每張照片放進「目前最短」的那一欄，四欄底部才會差不多齊（順序大致仍是由左到右、由上到下）
const columns = Array.from({ length: COLS }, () => [])
const heights = Array.from({ length: COLS }, (_, c) => (c % 2 ? 0.34 : 0)) // 偶數欄有往下錯開
for (const p of photos) {
  const c = heights.indexOf(Math.min(...heights))
  const [w, h] = p.r.split('/').map(Number)
  columns[c].push(p)
  heights[c] += h / w + 0.085 // 照片高度（以欄寬為 1）+ 間距
}

const open = ref(-1) // 目前大圖是第幾張，-1 = 關閉
const root = ref(null)
let ctx = null

onMounted(() => {
  if (reducedMotion) return
  ctx = gsap.context((self) => {
    const q = gsap.utils.selector(root.value)
    // 欄位視差
    q('.col').forEach((col, c) => {
      gsap.fromTo(
        col,
        { y: -DRIFT[c] },
        {
          y: DRIFT[c],
          ease: 'none',
          scrollTrigger: { trigger: root.value, start: 'top bottom', end: 'bottom top', scrub: 0.6 },
        },
      )
    })

    // 照片揭開：同一時間進畫面的幾張一起，依序錯開
    const cards = q('.card')
    gsap.set(cards, { clipPath: 'inset(100% 0% 0% 0%)' })
    gsap.set(q('.card img'), { scale: 1.3 })
    ScrollTrigger.batch(cards, {
      start: 'top 92%',
      once: true,
      onEnter: (batch) => {
        gsap.to(batch, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'expo.inOut', stagger: 0.12 })
        gsap.to(batch.map((b) => b.querySelector('img')), { scale: 1, duration: 1.8, ease: 'expo.out', stagger: 0.12, delay: 0.15 })
      },
    })
  }, root.value)
})
onBeforeUnmount(() => ctx?.revert())
</script>

<template>
  <div ref="root" class="wall">
    <div v-for="(col, c) in columns" :key="c" class="col">
      <button
        v-for="p in col"
        :key="p.src"
        class="card"
        :class="{ contain: p.fit === 'contain' }"
        :style="{ aspectRatio: p.r }"
        :aria-label="`放大看${p.caption || `照片 ${p.i + 1}`}`"
        @click="open = p.i"
      >
        <img :src="p.src" :alt="p.caption || `照片 ${p.i + 1}`" loading="lazy" decoding="async" />
        <span v-if="p.caption" class="caption">{{ p.caption }}</span>
      </button>
    </div>
  </div>

  <PhotoLightbox v-model:index="open" :photos="photos" />
</template>

<style scoped>
.wall {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 24px;
  align-items: start;
  /* 上下留空間給欄位視差位移，不會壓到標題或下一個區塊 */
  padding: 110px 0;
  margin: -110px 0 -60px;
}
.col { display: flex; flex-direction: column; gap: 24px; will-change: transform; }
/* 第 2、4 欄往下錯開，形成錯落的牆面 */
.col:nth-child(even) { margin-top: 96px; }

.card {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: 6px;
  overflow: hidden;
  background: var(--blush-light);
  cursor: zoom-in;
  box-shadow: 0 14px 36px rgba(61, 86, 132, 0.14);
}
.card img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: filter 0.6s ease;
}
.card.contain { background: var(--paper); }
.card.contain img { object-fit: contain; }
/* 滑過時：照片微微變亮，外框浮起 */
.card::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: inset 0 0 0 0 rgba(255, 253, 248, 0.8);
  transition: box-shadow 0.4s ease;
}
.card:hover::after { box-shadow: inset 0 0 0 8px rgba(255, 253, 248, 0.8); }
.card:hover img { filter: brightness(1.06) saturate(1.05); }
.card:focus-visible { outline: 2px solid var(--primary); outline-offset: 4px; }

.caption {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 28px 12px 12px;
  background: linear-gradient(transparent, rgba(61, 86, 132, 0.55));
  color: #fff;
  font-size: 0.85rem;
  letter-spacing: 0.2em;
}
</style>
