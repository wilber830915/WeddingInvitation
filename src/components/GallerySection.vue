<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue'
import config from '../config.js'
import { device } from '../device.js'
import GalleryWall from './GalleryWall.vue'

const photos = config.photos
const track = ref(null)
const current = ref(0)
let timer

// 只載入目前看得到的前後幾張，看過的就保留，62 張照片不會一進來就全部下載
// （平板一次看兩張，所以往後多載一張）
const loaded = ref(new Set([0, 1, 2, 3, photos.length - 1]))
watch(current, (c) => {
  const next = new Set(loaded.value)
  for (let d = -2; d <= 3; d++) next.add((c + d + photos.length) % photos.length)
  loaded.value = next
})

// 用 CSS scroll-snap 做輪播：手機、平板可以直接滑，也可以點左右箭頭
// 手機一次一張、平板一次兩張，所以每一步的寬度要用實際的照片間距量
function metrics() {
  const el = track.value
  const [a, b] = el.children
  const stepW = b ? b.offsetLeft - a.offsetLeft : el.clientWidth
  const perView = Math.max(1, Math.round(el.clientWidth / stepW))
  return { el, stepW, last: photos.length - perView }
}
function goTo(i) {
  if (!track.value) return
  const { el, stepW, last } = metrics()
  const n = i > last ? 0 : i < 0 ? last : i // 頭尾相接
  el.scrollTo({ left: n * stepW, behavior: 'smooth' })
}
function onScroll() {
  const { el, stepW } = metrics()
  current.value = Math.round(el.scrollLeft / stepW)
}
function autoplay() {
  clearInterval(timer)
  timer = setInterval(() => goTo(current.value + 1), 4500)
}
function step(d) {
  goTo(current.value + d)
  autoplay() // 手動切換後重新計時
}

// 桌機改成照片牆，不需要輪播計時
watch(device, (v) => (v === 'desktop' ? clearInterval(timer) : autoplay()))
onMounted(() => device.value !== 'desktop' && autoplay())
onUnmounted(() => clearInterval(timer))
</script>

<template>
  <section class="gallery">
    <h3 class="section-title" v-reveal>Our Moments</h3>
    <p class="section-sub" v-reveal>我們的故事</p>

    <!-- 桌機：照片牆 -->
    <GalleryWall v-if="device === 'desktop'" />

    <!-- 手機、平板：輪播 -->
    <template v-else>
      <div class="frame" v-reveal>
        <div ref="track" class="track" @scroll.passive="onScroll" @pointerdown="autoplay">
          <figure v-for="(p, i) in photos" :key="p.src" class="slide" :class="{ contain: p.fit === 'contain' }">
            <img
              :src="loaded.has(i) ? p.src : undefined"
              :alt="p.caption || `照片 ${i + 1}`"
              loading="lazy"
              decoding="async"
            />
            <figcaption v-if="p.caption">{{ p.caption }}</figcaption>
          </figure>
        </div>
        <button class="nav prev" aria-label="上一張" @click="step(-1)">‹</button>
        <button class="nav next" aria-label="下一張" @click="step(1)">›</button>
      </div>
      <p class="counter">
        <span>{{ String(current + 1).padStart(2, '0') }}</span> / {{ String(photos.length).padStart(2, '0') }}
      </p>
    </template>
  </section>
</template>

<style scoped>
.frame {
  position: relative;
  padding: 10px;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 20px;
  box-shadow: 0 10px 30px rgba(94, 122, 90, 0.12);
}
.track { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; border-radius: 12px; scrollbar-width: none; }
.track::-webkit-scrollbar { display: none; }
.slide { flex: 0 0 100%; scroll-snap-align: start; position: relative; background: var(--cream); }
.slide img { width: 100%; aspect-ratio: 4 / 5; object-fit: cover; display: block; }
/* 不能裁切的照片（例如求婚牌子）整張顯示 */
.slide.contain img { object-fit: contain; }
figcaption {
  position: absolute; left: 0; right: 0; bottom: 0;
  padding: 32px 12px 14px;
  background: linear-gradient(transparent, rgba(63, 74, 60, 0.55));
  color: #fff; letter-spacing: 0.2em;
}
.nav {
  position: absolute;
  top: 50%;
  translate: 0 -50%;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid var(--line);
  background: rgba(255, 253, 248, 0.85);
  color: var(--sage-dark);
  font-size: 1.5rem;
  line-height: 1;
  cursor: pointer;
  display: grid;
  place-items: center;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}
.nav.prev { left: 18px; }
.nav.next { right: 18px; }
.counter {
  margin-top: 16px;
  font-family: var(--serif-en);
  letter-spacing: 0.2em;
  color: var(--muted);
}
.counter span { color: var(--sage-dark); font-size: 1.2rem; }

/* ── 平板：一次看兩張，箭頭放大 ── */
@media (min-width: 768px) {
  .frame { padding: 14px; border-radius: 24px; }
  .track { gap: 14px; border-radius: 0; }
  .slide { flex-basis: calc(50% - 7px); border-radius: 12px; overflow: hidden; }
  .nav { width: 52px; height: 52px; font-size: 1.9rem; }
  .nav.prev { left: -26px; }
  .nav.next { right: -26px; }
}
/* 桌機版不用輪播，section 可以比其他區塊更寬 */
@media (min-width: 1200px) and (hover: hover) and (pointer: fine) {
  .gallery { max-width: 1320px; }
}
</style>
