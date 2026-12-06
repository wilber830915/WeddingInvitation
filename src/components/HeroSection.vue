<script setup>
import { computed } from 'vue'
import config from '../config.js'
import { device } from '../device.js'
import HeroPhoto from './HeroPhoto.vue'

const d = new Date(config.date)
const dateText = computed(() =>
  d.toLocaleDateString('zh-TW', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long', timeZone: 'Asia/Taipei' }),
)
const dotDate = `${d.getFullYear()} . ${String(d.getMonth() + 1).padStart(2, '0')} . ${String(d.getDate()).padStart(2, '0')}`
</script>

<template>
  <section class="hero" :class="{ split: device === 'desktop' && config.heroPhoto }">
    <!-- 桌機：左邊大照片、右邊文字；手機、平板只有文字 -->
    <HeroPhoto v-if="device === 'desktop' && config.heroPhoto" />

    <div class="body">
      <img class="bouquet" :src="'decor/hydrangea-white-purple.webp'" alt="" v-reveal />
      <p class="eyebrow" v-reveal>WE ARE GETTING MARRIED</p>
      <h2 v-reveal>{{ config.groom.name }} <span>&amp;</span> {{ config.bride.name }}</h2>
      <p class="dot-date" v-reveal>{{ dotDate }}</p>
      <div class="text" v-reveal>
        <p v-for="line in config.invitationText" :key="line">{{ line }}</p>
      </div>
      <p class="date-zh" v-reveal>{{ dateText }}</p>

      <!-- 雙方家長 -->
      <div class="parents" v-reveal>
        <div>
          <p class="side">男方家長</p>
          <p v-for="n in config.parents.groom" :key="n" class="names">{{ n }}</p>
        </div>
        <span class="divider" />
        <div>
          <p class="side">女方家長</p>
          <p v-for="n in config.parents.bride" :key="n" class="names">{{ n }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero { position: relative; padding-top: 24px; }
/* 標題上方的繡球花束；白底用 multiply 融進米白背景 */
.bouquet { display: block; width: min(56vw, 230px); margin: 0 auto 4px; mix-blend-mode: multiply; }
.eyebrow { letter-spacing: 0.35em; font-size: 0.75rem; color: var(--muted); }
h2 { font-weight: 600; font-size: 1.9rem; letter-spacing: 0.15em; margin: 12px 0 4px; }
h2 span { font-family: var(--serif-en); font-style: italic; color: var(--blush); font-weight: 400; }
.dot-date { font-family: var(--serif-en); font-size: 1.5rem; color: var(--sage-dark); letter-spacing: 0.1em; }
.text { margin: 36px 0; color: var(--muted); letter-spacing: 0.12em; }
.parents {
  display: flex;
  justify-content: center;
  align-items: stretch;
  gap: 20px;
  margin-top: 36px;
}
.parents > div { flex: 1; max-width: 200px; }
.side { font-size: 0.75rem; letter-spacing: 0.3em; color: var(--muted); margin-bottom: 6px; }
.parents .names { letter-spacing: 0.2em; line-height: 1.9; } /* 一行一位 */
.divider { width: 1px; background: var(--line); }
.date-zh { display: inline-block; padding: 6px 20px; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); letter-spacing: 0.2em; }

/* ── 平板：字放大一點 ── */
@media (min-width: 768px) {
  .hero { padding-top: 48px; }
  .bouquet { width: 260px; }
  h2 { font-size: 2.4rem; }
  .dot-date { font-size: 1.8rem; }
  .text { font-size: 1.1rem; }
}

/* ── 桌機：照片 + 文字兩欄 ── */
@media (min-width: 1200px) and (hover: hover) and (pointer: fine) {
  .hero.split {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
    gap: 88px;
    align-items: center;
    padding-top: 96px;
  }
  h2 { font-size: 2.7rem; }
}
</style>
