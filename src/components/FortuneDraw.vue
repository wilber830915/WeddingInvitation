<!-- 抽籤：點籤筒 → 籤筒搖一搖、跳出一支籤 → 翻開變成籤詩卡
     - 第一支在載入頁面時就決定了（src/data/places.js 的 fortune），重新整理會重新洗牌
     - 籤詩卡：你抽到的故事是「爬到 ○○ 山頂的我們」、籤等級（吉 ~ 宇宙吉）、照片、說明、地點
     - 「再抽一支」：籤詩卡收起來、籤筒回來再搖一次，抽過的不會再抽到（全部抽完才重新洗牌）
     - 「看其他的故事」→ 通知外層打開地圖 -->
<script setup>
import { ref, shallowRef, computed, nextTick } from 'vue'
import { gsap } from 'gsap'
import { priority } from '../data/preload.js'
import { fortune, nextFortune, upcomingFortune, storyTitle, thumb, zhNumber, STORY_PLACEHOLDER } from '../data/places.js'
import { reducedMotion } from '../device.js'
import LoadingImg from './LoadingImg.vue'

const emit = defineEmits(['explore'])

const f = shallowRef(fortune)
const p = computed(() => f.value.place)
const title = computed(() => storyTitle(p.value))
// 「的我們」不要被拆成兩行：分成前段和結尾
const titleTail = computed(() => (title.value.endsWith('的我們') ? '的我們' : ''))
const titleHead = computed(() => title.value.slice(0, title.value.length - titleTail.value.length))
const no = computed(() => zhNumber(f.value.no))
const meta = computed(() => {
  const x = p.value
  return [x.elevation && `${x.elevation.toLocaleString()} m`, x.baiyue && '百岳', x.note].filter(Boolean)
})

const drawn = ref(false)
const busy = ref(false)
const photoIdx = ref(0)
const root = ref(null)

// 籤筒裡的籤：每支都以「插在筒口的那一點」為中心轉一點角度，
// 所以在筒口一定落在筒口寬度以內，往上才微微散開，不會穿出筒壁（中間那支是要被抽出來的）
const MOUTH_Y = 96 // 筒口的高度
const sticks = [
  { x: 56, h: 86, r: -8 },
  { x: 65, h: 98, r: -5 },
  { x: 72, h: 90, r: -2 },
  { x: 89, h: 94, r: 2 },
  { x: 96, h: 84, r: 5 },
  { x: 105, h: 96, r: 8 },
]

async function draw() {
  if (busy.value || drawn.value) return
  busy.value = true
  if (reducedMotion) {
    drawn.value = true
    return
  }
  const q = gsap.utils.selector(root.value)
  await gsap
    .timeline()
    // 搖籤筒：左右晃、籤跟著跳
    .to(q('.tube'), { rotation: -9, duration: 0.09, ease: 'power1.inOut', transformOrigin: '50% 95%' })
    .to(q('.tube'), { rotation: 9, duration: 0.18, ease: 'power1.inOut', repeat: 4, yoyo: true })
    .to(q('.tube'), { rotation: 0, duration: 0.12 })
    .to(q('.stick'), { y: () => gsap.utils.random(-10, 0), duration: 0.09, repeat: 6, yoyo: true, stagger: 0.02 }, 0)
    // 抽出來的那支往上飛
    .to(q('.pick'), { y: -150, rotation: 8, duration: 0.7, ease: 'back.out(1.6)' })
    .to(q('.draw'), { autoAlpha: 0, scale: 0.92, duration: 0.35, ease: 'power2.in' }, '+=0.15')
  drawn.value = true
  await nextTick()
  const c = gsap.utils.selector(root.value)
  gsap
    .timeline()
    .fromTo(c('.card'), { autoAlpha: 0, y: 40, rotationX: -35, transformPerspective: 1200 }, { autoAlpha: 1, y: 0, rotationX: 0, duration: 0.9, ease: 'power3.out' })
    .fromTo(c('.reveal-item'), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.08, ease: 'power2.out' }, 0.3)
    // 籤等級像蓋印章一樣「碰」一下
    .fromTo(c('.level'), { scale: 2.4, autoAlpha: 0, rotation: -18 }, { scale: 1, autoAlpha: 1, rotation: 0, duration: 0.45, ease: 'back.out(2.2)' }, 0.9)
}

// 再抽一支：籤詩卡往後翻走 → 籤筒回來 → 自動再搖一次
async function redraw() {
  if (busy.value === 'redraw') return
  busy.value = 'redraw'
  if (!reducedMotion) {
    await gsap.to(root.value.querySelector('.card'), { autoAlpha: 0, y: -30, rotationX: 35, transformPerspective: 1200, duration: 0.4, ease: 'power2.in' })
  }
  f.value = nextFortune()
  priority(upcomingFortune().place.photos) // 再下一支的照片先載
  photoIdx.value = 0
  drawn.value = false
  busy.value = false
  await nextTick()
  if (!reducedMotion) {
    root.value.querySelector('.tube-btn')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    await gsap.fromTo(root.value.querySelector('.draw'), { autoAlpha: 0, scale: 0.9 }, { autoAlpha: 1, scale: 1, duration: 0.35, ease: 'back.out(1.6)' })
  }
  draw()
}
</script>

<template>
  <div ref="root" class="fortune">
    <!-- 抽籤前：籤筒 -->
    <div v-if="!drawn" class="draw">
      <p class="ask" v-reveal>抽一支籤，看看你抽到我們的哪個故事</p>
      <button class="tube-btn" :disabled="busy" aria-label="抽籤" @click="draw">
        <svg class="tube" viewBox="0 0 160 230" aria-hidden="true">
          <defs>
            <!-- 筒身：左右暗、中間亮，看起來是圓筒 -->
            <linearGradient id="ft-body" x1="0" x2="1">
              <stop offset="0" stop-color="#34496f" />
              <stop offset="0.38" stop-color="#7f97c3" />
              <stop offset="0.7" stop-color="#5b78a8" />
              <stop offset="1" stop-color="#2f4266" />
            </linearGradient>
            <!-- 筒口裡面：越裡面越暗 -->
            <linearGradient id="ft-inner" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#1f2c47" />
              <stop offset="1" stop-color="#34496f" />
            </linearGradient>
          </defs>
          <!-- 由後到前畫：筒口裡面 → 籤 → 筒身（上緣是筒口的前半圈）→ 筒口前緣 -->
          <ellipse class="inner" cx="80" :cy="MOUTH_Y" rx="46" ry="10" />
          <g v-for="(s, i) in sticks" :key="i" class="stick" :transform="`rotate(${s.r} ${s.x} ${MOUTH_Y})`">
            <rect :x="s.x - 4" :y="MOUTH_Y - s.h" width="8" :height="s.h + 100" rx="3" class="wood" />
            <rect :x="s.x - 4" :y="MOUTH_Y - s.h" width="8" height="16" rx="3" class="tip" />
          </g>
          <g class="stick pick">
            <rect x="76" :y="MOUTH_Y - 104" width="9" height="210" rx="3" class="wood" />
            <rect x="76" :y="MOUTH_Y - 104" width="9" height="18" rx="3" class="tip" />
          </g>
          <path class="body" d="M34 96 A 46 10 0 0 0 126 96 L 120 214 Q 120 222 112 222 L 48 222 Q 40 222 40 214 Z" />
          <path class="rim" d="M34 96 A 46 10 0 0 0 126 96" />
          <path class="band" d="M36.5 132 Q 80 144 123.5 132" />
          <path class="band" d="M39.3 192 Q 80 203 120.7 192" />
          <!-- 紅紙：運籤 -->
          <rect class="paper" x="67" y="142" width="26" height="40" rx="2" />
          <text class="paper-text" x="80" y="155">運</text>
          <text class="paper-text" x="80" y="171">籤</text>
        </svg>
        <span class="tap">點我抽籤</span>
      </button>
      <button class="skip" @click="emit('explore')">直接看地圖 →</button>
    </div>

    <!-- 抽到的籤詩 -->
    <article v-else class="card" :aria-label="`第${no}籤：${title}`">
      <!-- 左邊（手機是上面）直書的籤號 -->
      <div class="band">
        <span>第{{ no }}籤</span>
      </div>

      <figure class="photo reveal-item">
        <!-- 照片還沒載好時顯示載入動畫 -->
        <LoadingImg class="main" :src="p.photos[photoIdx]" :alt="p.name" />
        <div v-if="p.photos.length > 1" class="thumbs">
          <button
            v-for="(src, i) in p.photos"
            :key="src"
            :class="{ on: i === photoIdx }"
            :aria-label="`第 ${i + 1} 張`"
            @click="photoIdx = i"
          ><img :src="thumb(src)" alt="" /></button>
        </div>
      </figure>

      <div class="text">
        <span class="level">{{ f.level }}</span>
        <p class="lead reveal-item">你抽到的故事是</p>
        <!-- 「的我們」不要被拆成兩行 -->
        <h4 class="title reveal-item">{{ titleHead }}<span class="nowrap">{{ titleTail }}</span></h4>
        <p class="story reveal-item" :class="{ empty: !p.story }">{{ p.story || STORY_PLACEHOLDER }}</p>
        <dl class="meta reveal-item">
          <div><dt>地點</dt><dd>{{ p.name }}・{{ p.regionName }}</dd></div>
          <div v-if="meta.length"><dt>紀錄</dt><dd>{{ meta.join(' · ') }}</dd></div>
        </dl>
        <div class="actions reveal-item">
          <button class="again" @click="redraw">再抽一支</button>
          <button class="more" @click="emit('explore')">看其他的故事 <span aria-hidden="true">→</span></button>
        </div>
      </div>
    </article>
  </div>
</template>

<style scoped>
.fortune { padding: 0 24px; }

/* ── 籤筒 ── */
.draw { display: grid; justify-items: center; gap: 6px; }
.ask { letter-spacing: 0.2em; color: var(--muted); font-size: 0.95rem; }
.tube-btn {
  position: relative;
  display: grid;
  justify-items: center;
  padding: 8px 24px 0;
  border: 0;
  background: none;
  cursor: pointer;
  font: inherit;
}
.tube-btn:disabled { cursor: default; }
.tube {
  width: 170px;
  height: auto;
  overflow: visible;
  filter: drop-shadow(0 14px 18px rgba(61, 86, 132, 0.18));
  animation: sway 3.2s ease-in-out infinite;
  transform-origin: 50% 95%;
}
.tube-btn:hover .tube { animation-duration: 1.2s; }
.tube-btn:disabled .tube { animation: none; }
@keyframes sway {
  0%, 100% { rotate: -2deg; }
  50% { rotate: 2deg; }
}
.wood { fill: #ecd9b4; stroke: #c9ad7f; stroke-width: 0.8; }
.tip { fill: var(--rose); }
/* 藍色籤筒 */
.inner { fill: url(#ft-inner); stroke: #a9c0e2; stroke-width: 2; }
.body { fill: url(#ft-body); }
.rim { fill: none; stroke: #c3d4ee; stroke-width: 3; stroke-linecap: round; }
.band { fill: none; stroke: #a9c0e2; stroke-width: 3; opacity: 0.8; }
.paper { fill: var(--rose); }
.paper-text { fill: #fff6e6; font-size: 14px; text-anchor: middle; dominant-baseline: middle; font-family: var(--serif-zh); font-weight: 600; }
.tap {
  margin-top: 6px;
  padding: 6px 22px;
  border-radius: var(--radius-pill);
  background: var(--primary);
  color: #fff;
  letter-spacing: 0.25em;
  font-size: 0.9rem;
  box-shadow: 0 6px 16px rgba(61, 86, 132, 0.2);
  transition: transform 0.2s;
}
.tube-btn:hover .tap { transform: translateY(-2px); }
.skip {
  margin-top: 10px;
  border: 0;
  background: none;
  font: inherit;
  font-size: 0.85rem;
  letter-spacing: 0.15em;
  color: var(--muted);
  text-decoration: underline;
  text-underline-offset: 4px;
  cursor: pointer;
}

/* ── 籤詩卡 ── */
.card {
  position: relative;
  max-width: 920px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: 1fr;
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--paper);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-lift);
  text-align: left;
}
.band {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px;
  background: var(--primary);
  color: #fff6e6;
  letter-spacing: 0.5em;
  font-weight: 600;
}
.photo { margin: 0; padding: 14px 14px 0; }
/* 照片框：固定 4:5，載入中時也先佔好位置 */
.photo > .limg {
  aspect-ratio: 4 / 5;
  height: auto;
  border-radius: calc(var(--radius-md) - 6px);
  background: var(--cream);
}
.photo :deep(img.main) { width: 100%; height: 100%; object-fit: cover; display: block; }
.thumbs { display: flex; gap: 6px; margin-top: 8px; }
.thumbs button { width: 44px; height: 44px; padding: 0; border: 2px solid transparent; border-radius: var(--radius-sm); overflow: hidden; cursor: pointer; opacity: 0.6; background: none; }
.thumbs button.on { border-color: var(--primary); opacity: 1; }
.thumbs img { width: 100%; height: 100%; object-fit: cover; display: block; }

.text { position: relative; padding: 20px 22px 22px; display: grid; align-content: start; gap: 6px; }
/* 籤等級：紅色印章 */
.level {
  position: absolute;
  top: -34px;
  right: 18px;
  min-width: 68px;
  height: 68px;
  padding: 0 10px;
  display: grid;
  place-items: center;
  border: 3px double var(--rose);
  border-radius: var(--radius-sm);
  background: rgba(255, 253, 248, 0.95);
  color: var(--rose);
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  rotate: -12deg;
  box-shadow: 0 6px 14px rgba(196, 112, 108, 0.22);
}
.lead { font-size: 0.85rem; letter-spacing: 0.3em; color: var(--muted); }
.title { font-size: 1.45rem; line-height: 1.5; letter-spacing: 0.12em; color: var(--primary); font-weight: 600; padding-right: 64px; }
.nowrap { white-space: nowrap; }
.story { margin-top: 6px; line-height: 1.9; }
.story.empty { color: var(--muted); font-style: italic; opacity: 0.8; }
.meta { display: grid; gap: 4px; margin-top: 10px; padding-top: 12px; border-top: 1px dashed var(--line); font-size: 0.9rem; }
.meta div { display: flex; gap: 12px; }
.meta dt { color: var(--muted); letter-spacing: 0.2em; flex: none; }
.meta dd { font-family: var(--serif-en), var(--serif-zh); letter-spacing: 0.08em; }
/* 下方按鈕：再抽一支（外框）、看其他的故事（實心） */
.actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; margin-top: 16px; }
.again {
  padding: 10px 20px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--primary);
  background: transparent;
  color: var(--primary);
  font: inherit;
  letter-spacing: 0.2em;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}
.again:hover { background: var(--primary); color: #fff; }
/* 手機：兩顆按鈕縮小一點，才能排在同一行 */
@media (max-width: 767px) {
  .actions .again,
  .actions .more { padding: 9px 15px; font-size: 0.9rem; letter-spacing: 0.1em; }
}
.more {
  padding: 10px 22px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--primary);
  background: var(--primary);
  color: #fff;
  font: inherit;
  letter-spacing: 0.2em;
  cursor: pointer;
  transition: transform 0.2s, background 0.2s;
}
.more span { display: inline-block; transition: transform 0.2s; }
.more:hover { background: var(--ink); }
.more:hover span { transform: translateX(4px); }

/* ── 平板以上：籤號直書在左邊，照片左、文字右 ── */
@media (min-width: 768px) {
  .card { grid-template-columns: 56px minmax(0, 0.9fr) minmax(0, 1fr); }
  .band { writing-mode: vertical-rl; padding: 24px 0; font-size: 1.1rem; }
  .photo { padding: 18px 0 18px 18px; }
  .text { padding: 56px 32px 28px; align-content: stretch; }
  .level { top: 18px; right: 22px; }
  .title { font-size: 1.6rem; padding-right: 80px; }
  .actions { align-self: end; }
}
@media (min-width: 1200px) and (hover: hover) and (pointer: fine) {
  .tube { width: 200px; }
  .title { font-size: 1.9rem; }
  .text { padding: 64px 44px 32px; }
}
@media (prefers-reduced-motion: reduce) {
  .tube { animation: none; }
}
</style>
