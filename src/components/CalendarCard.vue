<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { gsap } from 'gsap'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import config from '../config.js'

gsap.registerPlugin(DrawSVGPlugin, ScrollTrigger)

// 依婚禮日期（台灣時間）產生當月的月曆
const parts = Object.fromEntries(
  new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Taipei', year: 'numeric', month: 'numeric', day: 'numeric' })
    .formatToParts(new Date(config.date))
    .map((p) => [p.type, +p.value]),
)
const { year, month, day } = parts
const monthName = new Date(year, month - 1, 1).toLocaleString('en-US', { month: 'long' }).toUpperCase()
const firstWeekday = new Date(year, month - 1, 1).getDay() // 0 = 星期日
const daysInMonth = new Date(year, month, 0).getDate()
const weekdays = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
// 前面補空格，讓 1 號對齊正確的星期
const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)]

const card = ref(null)
const heart = ref(null)
let ctx = null

onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  ctx = gsap.context(() => {
    // 捲到月曆時，愛心像手畫一樣一筆畫出來，再輕輕跳一下
    gsap
      .timeline({ scrollTrigger: { trigger: card.value, start: 'top 75%', once: true } })
      .from(heart.value, { drawSVG: 0, duration: 1.4, ease: 'power2.inOut' })
      .to(heart.value, { scale: 1.12, transformOrigin: '50% 55%', duration: 0.25, yoyo: true, repeat: 1, ease: 'power1.inOut' })
  }, card.value)
})
onBeforeUnmount(() => ctx?.revert())
</script>

<template>
  <div ref="card" class="calendar" v-reveal>
    <p class="eyebrow">THE BIG DAY</p>
    <p class="month">{{ monthName }} {{ year }}</p>
    <div class="grid">
      <span v-for="w in weekdays" :key="w" class="weekday">{{ w }}</span>
      <span v-for="(d, i) in cells" :key="i" class="day" :class="{ wedding: d === day }">
        <template v-if="d">{{ d }}</template>
        <!-- 婚禮當天畫一顆手繪愛心 -->
        <svg v-if="d === day" class="heart" viewBox="0 0 60 56" aria-hidden="true">
          <path
            ref="heart"
            d="M30 50 C 12 38, 3 27, 5 16 C 7 6, 20 2, 28 11 C 30 13, 30 14, 30 15 C 31 9, 40 3, 49 6 C 58 10, 58 24, 48 34 C 42 40, 36 45, 31 51"
          />
        </svg>
      </span>
    </div>
  </div>
</template>

<style scoped>
.calendar {
  max-width: 360px;
  margin: 0 auto 40px;
  padding: 28px 20px 24px;
  border-radius: 6px;
  background: var(--sage-dark);
  color: #f4f1e8;
  box-shadow: 0 12px 30px rgba(63, 74, 60, 0.18);
  outline: 1px solid rgba(244, 241, 232, 0.35);
  outline-offset: -8px;
}
.eyebrow {
  font-family: var(--serif-en);
  font-size: 1.5rem;
  letter-spacing: 0.12em;
  line-height: 1.2;
}
.month {
  font-family: var(--serif-en);
  letter-spacing: 0.25em;
  font-size: 0.85rem;
  margin: 4px 0 18px;
  opacity: 0.85;
}
.grid { display: grid; grid-template-columns: repeat(7, 1fr); row-gap: 10px; }
.weekday { font-size: 0.62rem; letter-spacing: 0.1em; opacity: 0.7; padding-bottom: 6px; }
.day {
  position: relative;
  font-family: var(--serif-en);
  font-size: 1.05rem;
  line-height: 2;
}
.day.wedding { font-weight: 600; color: #fff; }
.heart {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 44px;
  height: 41px;
  translate: -50% -52%;
  overflow: visible;
  pointer-events: none;
}
.heart path {
  fill: none;
  stroke: var(--blush);
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
