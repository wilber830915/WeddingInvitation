<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import config from '../config.js'
import { device, reducedMotion as reduced } from '../device.js'
import { collageDone, medium } from '../data/intro.js'
import { priority } from '../data/preload.js'

gsap.registerPlugin(ScrollTrigger)

// active = 喜帖已打開，開始播放進場動畫
const props = defineProps({ active: Boolean })

// 周圍小圖的位置（相對畫面 %）、寬度、比例、景深 d（滑鼠視差的移動量 px，越大動越多）
// 寬度單位：桌機、手機用 vw；平板用 vmin，直式橫式都不會擠到中間主圖
// 中間那張主圖另外處理，這裡只放周圍的圖
const desktopLayout = [
  { l: 5, t: 7, w: 15, r: '4/3', d: 38 },
  { l: 25, t: 20, w: 9, r: '1/1', d: 22 },
  { l: 3, t: 45, w: 12, r: '3/4', d: 30 },
  { l: 20, t: 68, w: 14, r: '4/3', d: 42 },
  { l: 38, t: 4, w: 8, r: '1/1', d: 18 },
  { l: 70, t: 6, w: 13, r: '3/4', d: 34 },
  { l: 85, t: 34, w: 11, r: '1/1', d: 26 },
  { l: 66, t: 54, w: 10, r: '1/1', d: 20 },
  { l: 80, t: 68, w: 15, r: '4/3', d: 44 },
]
const mobileLayout = [
  { l: 4, t: 5, w: 30, r: '4/3' },
  { l: 40, t: 2, w: 20, r: '1/1' },
  { l: 66, t: 6, w: 30, r: '3/4' },
  { l: -6, t: 34, w: 18, r: '3/4' },
  { l: 86, t: 46, w: 18, r: '1/1' },
  { l: 4, t: 78, w: 28, r: '1/1' },
  { l: 68, t: 77, w: 28, r: '3/4' },
]

// 平板：主圖在中間（約 40vmin 寬），周圍 7 張貼著四個角和左右兩側
const tabletLayout = [
  { l: 4, t: 6, w: 24, r: '4/3' },
  { l: 34, t: 3, w: 12, r: '1/1' },
  { l: 72, t: 5, w: 22, r: '3/4' },
  { l: 2, t: 40, w: 16, r: '3/4' },
  { l: 82, t: 42, w: 16, r: '1/1' },
  { l: 6, t: 74, w: 22, r: '1/1' },
  { l: 74, t: 76, w: 22, r: '4/3' },
]
const layouts = { mobile: mobileLayout, tablet: tabletLayout, desktop: desktopLayout }
const unit = computed(() => (device.value === 'tablet' ? 'vmin' : 'vw'))

// 第一張當中間主圖（原圖），其餘輪流填到周圍（周圍的圖小，用寬 480px 的中尺寸圖）；可在 config.introPhotos 另外指定
const pool = (config.introPhotos?.length ? config.introPhotos : config.photos).map((p) => p.src ?? p)
const heroSrc = pool[0]
const tiles = computed(() =>
  layouts[device.value].map((pos, i) => {
    // 往下捲時從中心往外飄：用圖片中心相對畫面中心的方向算出飄走的距離（vh）
    const cx = pos.l + pos.w / 2
    const cy = pos.t + 8
    return { ...pos, src: medium(pool[(i + 1) % pool.length]), dx: (cx - 50) * 0.7, dy: (cy - 50) * 0.9 }
  }),
)

const root = ref(null)
let ctx = null
let entered = false // 進場動畫開始了
let entryDone = false // 進場動畫播完了

// ── 先解碼照片：元件一掛上就開始（封面還蓋著），進場時多半早就解碼好了，動畫第一格不會卡 ──
let decoding = Promise.resolve()
function startDecode() {
  const imgs = [...(root.value?.querySelectorAll('img') ?? [])]
  priority(imgs.map((img) => img.getAttribute('src'))) // 開場拼貼的圖排在預先載入的最前面
  // decode() 失敗（例如圖片壞掉）也當作完成，不能擋住開場
  decoding = Promise.allSettled(imgs.map((img) => img.decode?.()))
}

// ── 手機、平板的漂浮：進場播完才開始；捲離開場區就暫停，捲回來再繼續 ──
let floats = []
let inView = true
function startFloats() {
  if (reduced || device.value === 'desktop' || floats.length || !entryDone) return
  const q = gsap.utils.selector(root.value)
  ctx.add(() => {
    floats = [...q('.tile .float'), ...q('.hero-float')].map((node, i) =>
      gsap.to(node, {
        x: gsap.utils.random(-5, 5),
        y: gsap.utils.random(-10, -5),
        duration: gsap.utils.random(2.6, 4),
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
        // 從靜止慢慢開始，每張錯開一點出發，不會一起動
        delay: i * 0.25,
        paused: !inView,
      }),
    )
  })
}
function setFloatsActive(on) {
  inView = on
  floats.forEach((t) => (on ? t.resume() : t.pause()))
}

// ── 建立所有動畫（切換手機/平板/桌機版面時會整個重建）──
function build() {
  ctx?.revert()
  ctx = gsap.context((self) => {
    const q = gsap.utils.selector(root.value)
    const tileEls = q('.tile')
    const floatEls = q('.tile .float')
    const vh = (n) => () => (n * window.innerHeight) / 100

    // 進場前先藏起來
    if (!entered) {
      gsap.set(q('.stage'), { autoAlpha: 0 })
      gsap.set([q('.hero-img'), q('.tile img'), q('.title > *'), q('.hint')], { autoAlpha: 0 })
    }

    // ScrollTrigger：往下捲 → 周圍照片往外飄散淡出 → 主圖、標題淡出；往上捲會倒帶
    gsap
      .timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: root.value,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.8, // 跟著捲動，但帶一點緩衝，比較柔
          invalidateOnRefresh: true,
        },
      })
      .to(q('.hint-wrap'), { autoAlpha: 0, duration: 0.12 }, 0)
      .to(tileEls, {
        x: (i) => vh(tiles.value[i].dx)(),
        y: (i) => vh(tiles.value[i].dy)(),
        scale: 0.88,
        autoAlpha: 0,
        duration: 0.55,
        stagger: { each: 0.015, from: 'center' },
      }, 0)
      // 粉色漸層慢慢淡掉，背景過渡成下方內容的米白色，不會有邊界
      .to(q('.tint'), { opacity: 0, duration: 0.8 }, 0)
      .to(q('.hero-wrap'), { autoAlpha: 0, scale: 1.08, duration: 0.45 }, 0.4)
      .to(q('.title'), { autoAlpha: 0, y: vh(-4), duration: 0.4 }, 0.45)

    if (reduced) return

    if (device.value !== 'desktop') {
      // 手機、平板：沒有滑鼠，每張圖各自緩慢漂浮（startFloats()，進場播完才開始）
      // 開場區捲出畫面（照片都已經淡出）就暫停，捲回來再繼續
      ScrollTrigger.create({
        trigger: root.value,
        start: 'top bottom',
        end: 'bottom bottom',
        onToggle: (st) => setFloatsActive(st.isActive),
      })
      self.add(() => () => (floats = [])) // ctx.revert() 會把漂浮動畫一起清掉
    } else {
      // 電腦：滑鼠視差，以主圖為中心，所有照片往滑鼠方向輕微移動，景深越大動越多
      const movers = [...floatEls, ...q('.hero-float')].map((node, i) => ({
        d: tiles.value[i]?.d ?? 10,
        x: gsap.quickTo(node, 'x', { duration: 0.9, ease: 'power3' }),
        y: gsap.quickTo(node, 'y', { duration: 0.9, ease: 'power3' }),
      }))
      const onMouse = (e) => {
        const mx = (e.clientX / window.innerWidth) * 2 - 1
        const my = (e.clientY / window.innerHeight) * 2 - 1
        movers.forEach((m) => {
          m.x(mx * m.d)
          m.y(my * m.d)
        })
      }
      window.addEventListener('mousemove', onMouse, { passive: true })
      self.add(() => () => window.removeEventListener('mousemove', onMouse))
    }
  }, root.value)
  // 切換版面重建時，進場早就播完了就直接開始漂浮（要在 ctx 指定好之後才呼叫）
  startFloats()
}

// ── 進場：背景 → 主圖 → 標題 → 周圍照片一張張出現 → 捲動提示 ──
// 照片只動 autoAlpha、scale、y：不做 filter: blur() 補間（每格都要重算模糊，手機會掉格）
async function playEnter() {
  if (entered) return
  entered = true
  ScrollTrigger.refresh() // 封面打開前 body 是鎖住的，重新量一次位置
  const q = gsap.utils.selector(root.value)
  if (reduced) {
    gsap.set([q('.stage'), q('.hero-img'), q('.tile img'), q('.title > *'), q('.hint')], { autoAlpha: 1 })
    entryDone = true
    collageDone.resolve()
    return
  }
  // 等照片解碼好再開始，最多等 0.3 秒（這時封面還蓋在上面淡出中，看不出來）；解碼失敗或太慢都不等
  await Promise.race([decoding, new Promise((r) => setTimeout(r, 300))])
  ctx.add(() => {
    gsap
      .timeline({
        defaults: { ease: 'expo.out' },
        onComplete: () => {
          entryDone = true
          startFloats()
          collageDone.resolve()
        },
      })
      .to(q('.stage'), { autoAlpha: 1, duration: 1, ease: 'power1.out' })
      .fromTo(q('.hero-img'), { autoAlpha: 0, scale: 1.1 }, { autoAlpha: 1, scale: 1, duration: 1.8 }, 0.4)
      .fromTo(q('.title > *'), { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 1.2, stagger: 0.15, ease: 'power3.out' }, 0.9)
      .fromTo(
        q('.tile img'),
        { autoAlpha: 0, y: 28, scale: 0.9 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 1.5, stagger: { each: 0.1, from: 'random' } },
        1.2,
      )
      .fromTo(q('.hint'), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 1, ease: 'power2.out' }, '-=0.8')
  })
}

watch(() => props.active, (v) => v && playEnter())
watch(device, async () => {
  await nextTick() // 等 Vue 換好版面再重建動畫
  startDecode()
  build()
  if (entered) {
    const q = gsap.utils.selector(root.value)
    gsap.set([q('.stage'), q('.hero-img'), q('.tile img'), q('.title > *'), q('.hint')], { autoAlpha: 1 })
  }
})

onMounted(() => {
  startDecode()
  build()
  if (props.active) playEnter()
})
onBeforeUnmount(() => ctx?.revert())
</script>

<template>
  <div ref="root" class="intro" :class="device">
    <div class="stage">
      <div class="tint"></div>

      <!-- 周圍小圖：tile 管捲動淡出 → float 管滑鼠/漂浮 → img 管進場 -->
      <div
        v-for="(t, i) in tiles"
        :key="device + i"
        class="tile"
        :style="{ left: t.l + '%', top: t.t + '%', width: t.w + unit }"
      >
        <div class="float">
          <img :src="t.src" alt="" :style="{ aspectRatio: t.r }" />
        </div>
      </div>

      <!-- 中間主圖 + 標題 -->
      <div class="center">
        <div class="hero-wrap">
          <div class="hero-float">
            <img class="hero-img" :src="heroSrc" alt="" />
          </div>
        </div>
        <div class="title">
          <p class="eyebrow">WE ARE GETTING MARRIED</p>
          <h1>{{ config.groom.en }} <em>&amp;</em> {{ config.bride.en }}</h1>
        </div>
      </div>

      <div class="hint-wrap">
        <div class="hint">
          <span>Scroll</span>
          <i></i>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 外層撐出捲動距離，內層 sticky 固定在畫面上；淡出由 GSAP ScrollTrigger 控制 */
.intro { position: relative; height: 240vh; height: 240dvh; }
.stage {
  position: sticky;
  top: 0;
  /* 手機網址列收合/展開時，dvh 會跟著變，永遠剛好滿版 */
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background: var(--cream); /* 跟下方內容同色，捲完不會有邊界 */
}
/* 淡藍白漸層疊在上面（跟封面緞帶同色系），隨捲動淡掉 */
.tint {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 45%, var(--paper), var(--primary-light) 150%);
}

img {
  display: block;
  width: 100%;
  object-fit: cover;
  border-radius: var(--radius-sm);
  box-shadow: var(--shadow-soft);
}

.tile { position: absolute; will-change: transform, opacity; }

/* ── 中間主圖 ── */
.center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 20px;
  pointer-events: none;
}
.hero-wrap { width: clamp(200px, 19vw, 340px); }
.hero-img { aspect-ratio: 3 / 4; }

.title { text-align: center; }
.eyebrow { letter-spacing: 0.4em; font-size: 0.72rem; color: var(--muted); }
h1 {
  font-family: var(--serif-en);
  font-weight: 400;
  font-size: clamp(2.2rem, 4vw, 3.6rem);
  color: var(--primary);
  line-height: 1.15;
}
h1 em { color: var(--blush); font-size: 0.75em; }

.mobile .hero-wrap { width: 46vw; }
.mobile h1 { font-size: clamp(2rem, 10vw, 2.8rem); }

/* 平板：用 vmin 算大小，橫放時主圖不會超出畫面高度 */
.tablet .hero-wrap { width: 40vmin; }
.tablet h1 { font-size: clamp(2.4rem, 6.5vmin, 3.4rem); }

/* ── 捲動提示 ── */
.hint-wrap {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
}
.hint {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  font-family: var(--serif-en);
  font-size: 0.8rem;
  letter-spacing: 0.3em;
  color: var(--muted);
}
.hint i { width: 1px; height: 40px; background: var(--line); position: relative; overflow: hidden; }
.hint i::after {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--primary);
  animation: drip 1.8s ease-in-out infinite;
}
@keyframes drip { from { transform: translateY(-100%); } to { transform: translateY(100%); } }
</style>
