<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import config from '../config.js'

const target = new Date(config.date).getTime()
const now = ref(Date.now())
let timer

onMounted(() => { timer = setInterval(() => (now.value = Date.now()), 1000) })
onUnmounted(() => clearInterval(timer))

const diff = computed(() => Math.max(0, target - now.value))
const done = computed(() => diff.value === 0)
const units = computed(() => {
  const s = Math.floor(diff.value / 1000)
  return [
    { label: '天', value: Math.floor(s / 86400) },
    { label: '時', value: Math.floor((s % 86400) / 3600) },
    { label: '分', value: Math.floor((s % 3600) / 60) },
    { label: '秒', value: s % 60 },
  ]
})
</script>

<template>
  <section>
    <h3 class="section-title" v-reveal>Countdown</h3>
    <p class="section-sub" v-reveal>距離婚禮還有</p>
    <p v-if="done" class="done" v-reveal>我們結婚啦！謝謝每一位的祝福 💐</p>
    <div v-else class="grid" v-reveal>
      <div v-for="u in units" :key="u.label" class="cell">
        <span class="num">{{ String(u.value).padStart(2, '0') }}</span>
        <span class="label">{{ u.label }}</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.cell {
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 16px 4px;
  display: flex;
  flex-direction: column;
}
.num { font-family: var(--serif-en); font-size: 2.2rem; color: var(--sage-dark); line-height: 1.1; font-variant-numeric: tabular-nums; }
.label { font-size: 0.8rem; color: var(--muted); }
.done { font-size: 1.2rem; color: var(--sage-dark); }

@media (min-width: 768px) {
  .grid { max-width: 640px; margin: 0 auto; gap: 20px; }
  .cell { padding: 24px 8px; border-radius: 20px; }
  .num { font-size: 3rem; }
  .label { font-size: 0.9rem; letter-spacing: 0.2em; }
}
@media (min-width: 1200px) and (hover: hover) and (pointer: fine) {
  .grid { max-width: 760px; gap: 28px; }
  .num { font-size: 3.6rem; }
}
</style>
