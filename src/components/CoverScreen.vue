<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { gsap } from 'gsap'
import BowArt from './BowArt.vue'
import RibbonArm from './RibbonArm.vue'
import config from '../config.js'

// pulled：緞帶被拉開的瞬間（App 在這時播音樂，必須在使用者手勢當下呼叫）
// open：白色開始淡出（App 解除捲動鎖定、啟動照片開場）
// done：動畫全部結束，App 移除封面
const emit = defineEmits(['pulled', 'open', 'done'])

// 左上圈縮小的支點（插圖 Frame 10 的座標）：圈連到結的地方
const LOOP_PIVOT = '460 400'

// 右下尾巴被拉長：不是整塊縮放，而是「越靠近末端被拉得越多」。
// 尾巴上緣（貼著右邊的圈）幾乎不動，所以不會裂開；越往末端也越往中線收窄，有被拉緊的感覺。
// 路徑裡只有 M / C 指令，數字一律是「x y」成對，所以可以兩個兩個處理。
const TAIL_TOP = 480 // 尾巴開始的高度（插圖座標）
const TAIL_END = 925 // 尾巴末端的高度
const TAIL_AXIS = 600 // 收窄時往這條垂直線靠
function stretchTail(d, len) {
  const nums = d.match(/-?\d*\.?\d+/g).map(Number)
  let k = 0
  return d.replace(/-?\d*\.?\d+/g, () => {
    const i = k++
    const x = nums[i - (i % 2)]
    const y = nums[i - (i % 2) + 1]
    const t = Math.min(1, Math.max(0, (y - TAIL_TOP) / (TAIL_END - TAIL_TOP))) // 0 = 上緣，1 = 末端
    const out = i % 2 === 0 ? TAIL_AXIS + (x - TAIL_AXIS) * (1 - 0.18 * t) : y + len * t ** 1.25
    return out.toFixed(2)
  })
}

// 中間的結被勒緊：左上那段被抽進結裡時，結的左邊往內縮、上下也收緊。
// 不是只動結本身（結和旁邊的緞帶會裂開），而是以結為中心「擠」一個範圍：
// 範圍裡所有的點（結、旁邊緞帶的末端、邊線）都照同一個規則移動，接縫永遠對得上；
// 離結越遠動得越少，結的右半邊不動。
const KNOT = { x: 509, y: 440, r: 125 } // 結的中心（插圖座標）、影響範圍
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
function pinch(d, k) {
  const nums = d.match(/-?\d*\.?\d+/g).map(Number)
  const out = []
  for (let i = 0; i < nums.length; i += 2) {
    const x = nums[i]
    const y = nums[i + 1]
    const dx = x - KNOT.x
    const dy = y - KNOT.y
    const near = Math.exp(-(dx * dx + dy * dy) / (KNOT.r * KNOT.r)) // 離結越近越接近 1
    const left = smooth((KNOT.x + 30 - x) / 90) // 只擠左邊：結的右半邊是 0
    const a = k * near * left
    out.push((x - dx * 0.45 * a).toFixed(2), (y - dy * 0.32 * a).toFixed(2))
  }
  let n = 0
  return d.replace(/-?\d*\.?\d+/g, () => out[n++])
}

const cover = ref(null)
const lid = ref(null)
const corners = ref([])
const label = ref(null)
const ARM_INDEX = { up: 0, down: 1, left: 2, right: 3 } // bands / arms 陣列裡的順序（跟畫的順序無關）
const bands = ref([]) // 上、下、左、右四段綁帶（外層：位置和角度）
const arms = ref([]) // 每段裡面的緞帶本身（拉的時候移動這層）
const bow = ref(null)
const hint = ref(null)
const arrow = ref(null)
const white = ref(null)

const dragging = ref(false)
const untied = ref(false)
const threshold = () => Math.min(150, window.innerHeight * 0.18)

let ctx = null // gsap.context：元件卸載時一次清掉所有動畫
let idleTweens = []
const part = (sel) => bow.value.$el.querySelectorAll(sel)

// ───────────────────────── 進場 ─────────────────────────
function playIntro() {
  // 十字綁帶和蝴蝶結一進來就在，不做進場動畫；只有花、標籤、提示淡入
  gsap
    .timeline({ defaults: { ease: 'power3.out' } })
    // 繡球花從角落綻放
    .from(corners.value, { opacity: 0, scale: 0.85, rotation: -4, duration: 1.4, stagger: 0.2 }, 0.1)
    .from(label.value, { opacity: 0, y: 24, duration: 1 }, 0.3)
    .from(hint.value, { opacity: 0, y: 12, duration: 0.8 }, 0.9)
    .add(startIdle)
}

// 待機：花輕輕搖、箭頭上下提示（緞帶和蝴蝶結保持不動）
function startIdle() {
  idleTweens = [
    ...corners.value.map((node, i) =>
      gsap.to(node, { rotation: i ? '-=1.5' : '+=1.5', duration: 3.2 + i, ease: 'sine.inOut', yoyo: true, repeat: -1 }),
    ),
    gsap.to(arrow.value, { y: 6, duration: 0.8, ease: 'sine.inOut', yoyo: true, repeat: -1 }),
  ]
}

// ───────────────────────── 拉的過程 ─────────────────────────
// 拉動進度 0→1 存在 proxy，GSAP 補間後再驅動 pullTl：拉起來滑順，也能來回拉
const proxy = { p: 0 }
let pullTl = null
const sync = () => pullTl?.progress(Math.min(1, Math.max(0, proxy.p)))
function pullTo(p, vars = {}) {
  gsap.to(proxy, { p, duration: 0.25, ease: 'power3.out', overwrite: true, onUpdate: sync, ...vars })
}

function buildPullTimeline() {
  const len = 380 // 尾巴末端最多往下拉多少（插圖座標，約為尾巴長度的 85%）
  pullTl = gsap.timeline({ paused: true, defaults: { ease: 'none', duration: 1 } })
  // 右下尾巴：亮面、陰影、邊線一起被拉長（GSAP 直接補間 path 的 d 屬性）
  part('.tail-r').forEach((node) => {
    pullTl.to(node, { attr: { d: stretchTail(node.getAttribute('d'), len) } }, 0)
  })
  // 結被勒緊：結、附近的緞帶、邊線一起往結的左邊擠（拉回去時也跟著鬆開）
  const squeezed = [...part('.static path'), ...part('.loop-tl')].map((node) => ({ node, d: node.getAttribute('d') }))
  const tight = { k: 0 }
  pullTl
    .to(tight, {
      k: 1,
      onUpdate: () => squeezed.forEach(({ node, d }) => node.setAttribute('d', pinch(d, tight.k))),
    }, 0)
    .to(part('.knot-shade'), { opacity: 1 }, 0)
    // 左上的圈：被抽進結裡，越拉越小，最後淡掉
    .to(part('.loop-tl'), { scale: 0.1, rotation: 18, svgOrigin: LOOP_PIVOT }, 0)
    .to(part('.loop-tl'), { opacity: 0, duration: 0.3 }, 0.7)
    .to(hint.value, { opacity: 0, y: 14, duration: 0.25 }, 0)
}

// 拖曳（滑鼠、手指都適用，畫面任何地方都能拉）
let startY = 0
function onDown(e) {
  if (untied.value) return
  dragging.value = true
  startY = e.clientY - (proxy.p * threshold()) / 0.8
  e.currentTarget.setPointerCapture?.(e.pointerId)
}
function onMove(e) {
  if (!dragging.value) return
  const p = (Math.max(0, e.clientY - startY) * 0.8) / threshold()
  if (p >= 1) untie() // 拉到底就切換
  else pullTo(p)
}
function onUp() {
  if (!dragging.value) return
  dragging.value = false
  if (!untied.value) springBack()
}
// 沒拉夠就彈回去（帶一點彈性）
function springBack() {
  pullTo(0, { duration: 0.9, ease: 'elastic.out(1, 0.45)' })
}

// 滑鼠滾輪往下滾也能拉
let wheelTimer = 0
function onWheel(e) {
  if (untied.value || e.deltaY <= 0) return
  const p = proxy.p + (e.deltaY * 0.3) / threshold()
  clearTimeout(wheelTimer)
  if (p >= 1) return untie()
  pullTo(p)
  wheelTimer = setTimeout(springBack, 260)
}

// ───────────────────────── 切換 ─────────────────────────
// 拉到底 → 蝴蝶結淡出 → 橫的綁帶由右往左抽走 → 直的綁帶由上往下抽走
// （抽的過程中畫面就開始變白）→ 白色淡出、照片開場淡入
function untie() {
  if (untied.value) return
  untied.value = true
  dragging.value = false
  clearTimeout(wheelTimer)
  idleTweens.forEach((t) => t.kill())
  emit('pulled')

  // 綁帶要整條移出畫面：螢幕寬（或高）再加上兩端藏起來的長度
  const [up, down, left, right] = arms.value
  const extra = up.offsetWidth * 2
  const acrossX = () => window.innerWidth + extra
  const acrossY = () => window.innerHeight + extra
  // 外層已經轉好角度，所以內層的 y 是沿著緞帶本身的方向：
  // 左段的「下方」朝右、右段的「下方」朝左；上段的「下方」朝下、下段的「下方」朝上
  gsap
    .timeline()
    .to(proxy, { p: 1, duration: 0.15, ease: 'power2.out', overwrite: true, onUpdate: sync })
    // 蝴蝶結拉完、解開淡出
    .to(bow.value.$el, { scale: 1.08, opacity: 0, duration: 0.45, ease: 'power2.in' })
    // 橫的綁帶：整條由右往左抽走
    .to(left, { y: () => -acrossX(), duration: 0.9, ease: 'power2.in' }, '-=0.1')
    .to(right, { y: acrossX, duration: 0.9, ease: 'power2.in' }, '<')
    // 直的綁帶：接著整條由上往下抽走
    .to(up, { y: acrossY, duration: 0.9, ease: 'power2.in' }, '-=0.35')
    .to(down, { y: () => -acrossY(), duration: 0.9, ease: 'power2.in' }, '<')
    // 不等抽完：直的一開始抽，畫面就同時慢慢變白
    .to(white.value, { opacity: 1, duration: 1, ease: 'power1.inOut' }, '<')
    .call(() => emit('open'))
    // 白色淡出，後面的照片開場同時淡入
    .to(cover.value, { opacity: 0, duration: 1.2, ease: 'power1.inOut' })
    .call(() => emit('done'))
}

onMounted(() => {
  ctx = gsap.context(() => {
    buildPullTimeline()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) startIdle()
    else playIntro()
  }, cover.value)
  window.addEventListener('wheel', onWheel, { passive: true })
})
onBeforeUnmount(() => {
  clearTimeout(wheelTimer)
  window.removeEventListener('wheel', onWheel)
  gsap.killTweensOf(proxy)
  ctx?.revert()
})
</script>

<template>
  <div
    ref="cover"
    class="cover"
    :class="{ dragging, untied }"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onUp"
  >
    <!-- 盒蓋 -->
    <div ref="lid" class="lid">
      <div class="frame"></div>
      <!-- 繡球花束：左上、右下各一束，只微微傾斜 -->
      <img :ref="(n) => (corners[0] = n)" class="corner tl" :src="'decor/hydrangea-white-purple.webp'" alt="" />
      <img :ref="(n) => (corners[1] = n)" class="corner br" :src="'decor/hydrangea.webp'" alt="" />

      <!-- 十字綁帶：從結往上下左右伸出四段，同一張圖轉不同角度。
           外層 .band 負責位置和角度，內層 .arm 才是緞帶本身（拉的時候往結的方向移動）
           - 橫的先畫、直的後畫：直的緞帶壓在橫的上面，交叉處看起來是一條綁在另一條上，不會兩條邊線疊在一起
           - 陰影加在外層 .bands 上，四段合成一個形狀只投一次影，交叉處不會出現深色的接縫 -->
      <div class="bands">
        <div
          v-for="dir in ['left', 'right', 'up', 'down']"
          :key="dir"
          :ref="(n) => (bands[ARM_INDEX[dir]] = n)"
          class="band"
          :class="dir"
        >
          <RibbonArm :ref="(c) => (arms[ARM_INDEX[dir]] = c?.$el)" />
        </div>
      </div>

      <!-- 盒蓋上的標籤 -->
      <div ref="label" class="label">
        <p class="eyebrow">WEDDING INVITATION</p>
        <h1>
          <span>{{ config.groom.en }}</span>
          <em>&amp;</em>
          <span>{{ config.bride.en }}</span>
        </h1>
        <p class="names">{{ config.groom.name }} · {{ config.bride.name }}</p>
      </div>

      <!-- 蝴蝶結：結的中心對齊綁帶交叉點 -->
      <div class="bow-anchor">
        <BowArt ref="bow" class="bow" />
        <button ref="hint" class="hint" type="button" @pointerdown.stop @click="untie">
          <span ref="arrow" class="arrow">↓</span>
          拉下緞帶，打開喜帖
        </button>
      </div>
    </div>

    <!-- 淡成白色用的遮罩 -->
    <div ref="white" class="white"></div>
  </div>
</template>

<style scoped>
.cover {
  position: fixed;
  inset: 0;
  z-index: 100;
  overflow: hidden;
  touch-action: none; /* 手指往下滑是在拉緞帶，而不是捲頁面 */
  user-select: none;
  cursor: grab;
  --bow-y: 61%;
  --bow-w: min(70vw, 340px); /* 蝴蝶結寬度，綁帶粗細也跟著它 */
}
.cover.dragging { cursor: grabbing; }
.cover.untied { pointer-events: none; }

/* ── 盒蓋：帶一點藍紫的白，跟藍色緞帶、繡球花同色系 ── */
.lid {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 35%, #fffdfa, #eceff9 150%);
}
.white {
  position: absolute;
  inset: 0;
  background: #fff;
  opacity: 0;
  pointer-events: none;
}
.frame {
  position: absolute;
  inset: 14px;
  border: 1px solid #dde3f1;
  border-radius: 6px;
  pointer-events: none;
}
/* 圖片是白底，multiply 讓白色在淺色背景上變透明 */
.corner {
  position: absolute;
  width: min(72vw, 440px);
  mix-blend-mode: multiply;
  pointer-events: none;
}
.corner.tl { top: max(-20vw, -130px); left: max(-22vw, -140px); rotate: 8deg; }
.corner.br { bottom: max(-22vw, -140px); right: max(-24vw, -150px); rotate: -12deg; }

/* ── 綁帶：從結往上下左右伸出四段，都是同一張圖，轉不同角度 ──
   每段的底邊中點都放在結上，以底邊中點為軸旋轉。
   --len = 從結到螢幕邊緣的距離 + --hide（多伸出去的長度，讓 V 字末端一開始藏在螢幕外） */
.band {
  /* 照示意圖的比例：緞帶寬約為蝴蝶結寬度的 38% */
  --arm-w: calc(var(--bow-w) * 0.38);
  /* 要比 V 字末端（約 0.7 倍寬）長，才藏得住 */
  --hide: calc(var(--arm-w) * 0.9);
  /* 多伸過結一點點，上下（左右）兩段在中間互相蓋住，不會因為像素取整露出細縫 */
  --over: 2px;
  position: absolute;
  left: 50%;
  top: calc(var(--bow-y) - var(--len));
  width: var(--arm-w);
  height: calc(var(--len) + var(--over));
  margin-left: calc(var(--arm-w) / -2);
  transform-origin: 50% calc(100% - var(--over));
}
.bands {
  position: absolute;
  inset: 0;
  pointer-events: none;
  filter: drop-shadow(0 2px 4px rgba(73, 107, 165, 0.18));
}
.band.up { --len: calc(var(--bow-y) + var(--hide)); }
.band.down { --len: calc(100% - var(--bow-y) + var(--hide)); rotate: 180deg; }
.band.left { --len: calc(50vw + var(--hide)); rotate: -90deg; }
.band.right { --len: calc(50vw + var(--hide)); rotate: 90deg; }
.band > * { height: 100%; }

/* ── 標籤 ── */
.label {
  position: absolute;
  left: 0;
  right: 0;
  margin: 0 auto;
  top: 9vh;
  width: min(82vw, 380px);
  padding: 22px 20px 20px;
  text-align: center;
  background: #fffdfa;
  border: 1px solid #dde3f1;
  border-radius: 4px;
  box-shadow: 0 8px 24px rgba(80, 100, 150, 0.1);
  outline: 1px solid #dde3f1;
  outline-offset: -8px;
}
.eyebrow { letter-spacing: 0.4em; font-size: 0.7rem; color: var(--muted); }
h1 {
  font-family: var(--serif-en);
  font-weight: 400;
  font-size: clamp(2.2rem, 10vw, 3.2rem);
  color: var(--sage-dark);
  line-height: 1.05;
  margin: 10px 0;
  display: flex;
  flex-direction: column;
}
h1 em { font-size: 0.6em; color: #93aedd; }
.names { letter-spacing: 0.3em; font-size: 0.95rem; }

/* ── 蝴蝶結 ── */
.bow-anchor {
  position: absolute;
  left: 50%;
  top: var(--bow-y);
  width: 0;
  height: 0;
}
/* 插圖 viewBox 是 (40, 50, 960×975)，結的中心約在 (515, 440)，往左上移讓結對準綁帶交叉點 */
.bow {
  position: absolute;
  width: var(--bow-w);
  left: calc(var(--bow-w) * -0.495);
  top: calc(var(--bow-w) * 975 / 960 * -0.4);
  overflow: visible;
  transform-origin: 49.5% 40%;
  filter: drop-shadow(0 6px 10px rgba(73, 107, 165, 0.25));
  will-change: transform;
}

.hint {
  position: absolute;
  left: 0;
  top: calc(var(--bow-w) * 0.64);
  translate: -50% 0;
  white-space: nowrap;
  /* 疊在直的緞帶上，加個淡淡的底讓字清楚 */
  border: 1px solid #dde3f1;
  border-radius: 999px;
  padding: 8px 18px;
  background: rgba(255, 253, 250, 0.9);
  box-shadow: 0 4px 14px rgba(73, 107, 165, 0.12);
  font: inherit;
  font-size: 0.85rem;
  letter-spacing: 0.15em;
  color: var(--ink);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.arrow { color: #6a93c7; font-size: 1.1rem; }
</style>
