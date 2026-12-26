<script setup>
// 封面：水彩雙層蝴蝶結綁在盒蓋上，往下拉（或點按鈕）解開
// 流程（p = 解開的進度 0→1，蝴蝶結各部位怎麼動見 WatercolorBow.vue）：
//   拖曳時 p 跟著手指；放手時超過 45% 就自動解開到底，不到就彈回去
//   p 到 0.70（蝴蝶結已經完全解開）就進主畫面：盒蓋、標籤淡出，開場照片開始、可以捲動
//   綁帶繼續往上、往左抽走，直接疊在喜帖上抽出畫面，p = 1 才移除封面
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { gsap } from 'gsap'
import WatercolorBow from './WatercolorBow.vue'
import config from '../config.js'

// pulled：確定解開的瞬間（App 在這時播音樂，必須在使用者手勢當下呼叫）
// open：進主畫面（App 解除捲動鎖定、啟動照片開場）
// done：動畫全部結束，App 移除封面
const emit = defineEmits(['pulled', 'open', 'done'])

const BOW_Y = 0.56 // 結在畫面高度的位置
const COMMIT = 0.45 // 放手時超過這個進度就自動解開
const OPEN_AT = 0.7 // 解到這裡就進主畫面（蝴蝶結已經不見，只剩綁帶在抽）

const cover = ref(null)
const lid = ref(null)
const corners = ref([])
const label = ref(null)
const bow = ref(null)
const hint = ref(null)
const arrow = ref(null)

const dragging = ref(false)
const untied = ref(false)
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
// 手指拉多長算拉到底
const fullPull = () => Math.min(480, window.innerHeight * 0.55)

let ctx = null // gsap.context：元件卸載時一次清掉所有動畫
let idleTweens = []

// ───────────────────────── 進場 ─────────────────────────
async function playIntro() {
  // 蝴蝶結的圖全部載好才出現，不會一塊一塊跳出來（最多等 2.5 秒）
  await Promise.race([bow.value.ready, new Promise((r) => setTimeout(r, 2500))])
  if (untied.value) return
  if (reducedMotion) {
    gsap.set(bow.value.$el, { autoAlpha: 1 })
    return startIdle()
  }
  gsap
    .timeline({ defaults: { ease: 'power3.out' } })
    .to(bow.value.$el, { autoAlpha: 1, duration: 0.6, ease: 'power1.out' }, 0)
    // 繡球花從角落綻放
    .from(corners.value, { opacity: 0, scale: 0.85, rotation: -4, duration: 1.4, stagger: 0.2 }, 0.1)
    .from(label.value, { opacity: 0, y: 24, duration: 1 }, 0.3)
    .from(hint.value, { opacity: 0, y: 12, duration: 0.8 }, 0.9)
    .add(startIdle)
}

// 待機：花輕輕搖、箭頭上下提示
function startIdle() {
  if (reducedMotion) return
  idleTweens = [
    ...corners.value.map((node, i) =>
      gsap.to(node, { rotation: i ? '-=1.5' : '+=1.5', duration: 3.2 + i, ease: 'sine.inOut', yoyo: true, repeat: -1 }),
    ),
    gsap.to(arrow.value, { y: 6, duration: 0.8, ease: 'sine.inOut', yoyo: true, repeat: -1 }),
  ]
}

// ───────────────────────── 進度 ─────────────────────────
// 進度 p 存在 proxy，GSAP 補間後畫到蝴蝶結上：拉起來滑順，也能來回拉
const proxy = { p: 0 }
let opened = false
function render() {
  const p = proxy.p
  bow.value?.draw(p)
  if (hint.value && !untied.value) hint.value.style.opacity = String(1 - Math.min(1, p / 0.15)) // 一拉提示就淡掉
  if (untied.value && !opened && p >= OPEN_AT) openNow()
}
function pullTo(p, vars = {}) {
  gsap.to(proxy, { p: Math.min(1, Math.max(0, p)), duration: 0.25, ease: 'power3.out', overwrite: true, onUpdate: render, ...vars })
}

// ───────────────────────── 拖曳 ─────────────────────────
// 滑鼠、手指都適用，畫面任何地方都能拉；移動超過幾 px 才算開始拉（點一下不會誤觸）
let startY = 0
let downY = 0
let moved = false
function onDown(e) {
  if (untied.value) return
  dragging.value = true
  moved = false
  downY = e.clientY
  startY = e.clientY - proxy.p * fullPull()
  e.currentTarget.setPointerCapture?.(e.pointerId)
}
function onMove(e) {
  if (!dragging.value) return
  if (!moved && Math.abs(e.clientY - downY) < 6) return
  moved = true
  const p = (e.clientY - startY) / fullPull()
  if (p >= 1) untie()
  else pullTo(p)
}
function onUp() {
  if (!dragging.value) return
  dragging.value = false
  if (untied.value) return
  if (proxy.p > COMMIT) untie()
  else springBack()
}
// 沒拉夠就彈回去：拉越多，回去越久一點
function springBack() {
  pullTo(0, { duration: Math.max(0.3, 1.1 * proxy.p), ease: 'power2.out' })
}

// 滑鼠滾輪往下滾也能拉（停下來時一樣看有沒有超過 45%）
let wheelTimer = 0
function onWheel(e) {
  if (untied.value || e.deltaY <= 0) return
  const p = proxy.p + (e.deltaY * 0.6) / fullPull()
  clearTimeout(wheelTimer)
  if (p >= 1) return untie()
  pullTo(p)
  wheelTimer = setTimeout(() => (proxy.p > COMMIT ? untie() : springBack()), 260)
}

// ───────────────────────── 解開 ─────────────────────────
// 從目前的進度自動播到底；點按鈕（從 0 開始）播慢一點，讓客人看清楚蝴蝶結怎麼解開
function untie(fromTap = false) {
  if (untied.value) return
  untied.value = true
  dragging.value = false
  clearTimeout(wheelTimer)
  idleTweens.forEach((t) => t.kill())
  emit('pulled')
  gsap.to(hint.value, { autoAlpha: 0, duration: 0.2 })

  if (reducedMotion) {
    // 減少動態效果：不播解開的過程，封面直接淡出
    openNow()
    gsap.to(cover.value, { autoAlpha: 0, duration: 0.4, onComplete: () => emit('done') })
    return
  }
  const from = proxy.p
  const duration = fromTap ? 3.2 : Math.max(0.9, 2.9 * (1 - from))
  gsap.to(proxy, {
    p: 1,
    duration,
    ease: (x) => x * (1.25 - 0.25 * x), // 一開始快一點，最後稍微放慢
    overwrite: true,
    onUpdate: render,
    onComplete: () => {
      openNow()
      emit('done')
    },
  })
}

// 進主畫面：盒蓋（底色、花）和標籤淡出，後面的喜帖露出來；綁帶還在上面繼續抽走
function openNow() {
  if (opened) return
  opened = true
  emit('open')
  gsap.to([lid.value, label.value], { autoAlpha: 0, duration: 0.6, ease: 'power1.out' })
}

onMounted(() => {
  ctx = gsap.context(() => {
    gsap.set(bow.value.$el, { autoAlpha: 0 })
    playIntro()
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
    :style="{ '--bow-y': BOW_Y * 100 + '%' }"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onUp"
  >
    <!-- 盒蓋：底色、外框、繡球花（進主畫面時淡出） -->
    <div ref="lid" class="lid">
      <div class="frame"></div>
      <img :ref="(n) => (corners[0] = n)" class="corner tl" :src="'decor/cover/hydrangea-white-purple.webp'" alt="" />
      <img :ref="(n) => (corners[1] = n)" class="corner br" :src="'decor/cover/hydrangea.webp'" alt="" />
    </div>

    <!-- 水彩蝴蝶結和十字綁帶（蓋滿整個封面，結在 --bow-y） -->
    <WatercolorBow ref="bow" :bow-y="BOW_Y" />

    <!-- 盒蓋上的標籤：壓在直的綁帶上面 -->
    <div ref="label" class="label">
      <p class="eyebrow">WEDDING INVITATION</p>
      <h1>
        <span>{{ config.groom.en }}</span>
        <em>&amp;</em>
        <span>{{ config.bride.en }}</span>
      </h1>
      <p class="names">{{ config.groom.name }} · {{ config.bride.name }}</p>
    </div>

    <!-- 不想拖曳也可以直接點（鍵盤也能按） -->
    <button ref="hint" class="hint" type="button" @pointerdown.stop @click="untie(true)">
      <span ref="arrow" class="arrow">↓</span>
      拉下緞帶，打開喜帖
    </button>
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
  -webkit-user-select: none;
  cursor: grab;
  /* 蝴蝶結寬度：跟 WatercolorBow.vue 的 layout() 同一個算法 */
  --bow-w: min(90vw, 420px, 62vh);
}
.cover.dragging { cursor: grabbing; }
.cover.untied { pointer-events: none; } /* 解開後馬上就能操作後面的喜帖 */

/* ── 盒蓋：帶一點藍紫的白，跟藍色緞帶、繡球花同色系 ── */
.lid {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 35%, #fffdfa, #eceff9 150%);
}
.frame {
  position: absolute;
  inset: 14px;
  border: 1px solid #dde3f1;
  border-radius: var(--radius-sm);
  pointer-events: none;
}
/* 封面專用的透明背景小圖（scripts/make-cover-decor.mjs 從白底原圖產生，寬 900px）；
   不用 mix-blend-mode: multiply，動畫時才不用每格做混合運算 */
.corner {
  position: absolute;
  width: min(72vw, 440px);
  pointer-events: none;
}
.corner.tl { top: max(-20vw, -130px); left: max(-22vw, -140px); rotate: 8deg; }
.corner.br { bottom: max(-22vw, -140px); right: max(-24vw, -150px); rotate: -12deg; }

/* ── 標籤 ── */
.label {
  position: absolute;
  left: 0;
  right: 0;
  margin: 0 auto;
  top: 8vh;
  width: min(82vw, 380px);
  padding: 22px 20px 20px;
  text-align: center;
  background: #fffdfa;
  border: 1px solid #dde3f1;
  border-radius: var(--radius-sm);
  box-shadow: 0 8px 24px rgba(80, 100, 150, 0.1);
  outline: 1px solid #dde3f1;
  outline-offset: -8px;
}
.eyebrow { letter-spacing: 0.4em; font-size: 0.7rem; color: var(--muted); }
h1 {
  font-family: var(--serif-en);
  font-weight: 400;
  font-size: clamp(2.2rem, 10vw, 3.2rem);
  color: var(--primary);
  line-height: 1.05;
  margin: 10px 0;
  display: flex;
  flex-direction: column;
}
h1 em { font-size: 0.6em; color: #93aedd; }
.names { letter-spacing: 0.3em; font-size: 0.95rem; }
/* 矮的手機（例如 iPhone SE）：標籤往上、縮小一點，不要壓到蝴蝶結 */
@media (max-height: 720px) {
  .label { top: 4vh; padding: 16px 18px 14px; }
  h1 { font-size: clamp(2rem, 9vw, 2.6rem); margin: 6px 0; }
}

/* ── 提示按鈕：在蝴蝶結尾巴下面 ── */
.hint {
  position: absolute;
  left: 50%;
  top: calc(var(--bow-y) + var(--bow-w) * 0.62);
  translate: -50% 0;
  min-height: 44px;
  white-space: nowrap;
  border: 1px solid #dde3f1;
  border-radius: var(--radius-pill);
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
