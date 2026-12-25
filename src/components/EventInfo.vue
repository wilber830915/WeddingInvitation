<script setup>
import CalendarCard from './CalendarCard.vue'
import config from '../config.js'

// 用「店名 + 地址」搜尋，Google 地圖比較能直接定位到餐廳
const mapQuery = encodeURIComponent(`${config.venue.name} ${config.venue.address}`)
const mapEmbed = `https://www.google.com/maps?q=${mapQuery}&output=embed`
const mapLink = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`

</script>

<template>
  <section>
    <h3 class="section-title" v-reveal>When &amp; Where</h3>
    <p class="section-sub" v-reveal>婚禮資訊</p>

    <!-- 手機：由上往下一欄；平板、桌機：左邊月曆、右邊流程與地點 -->
    <div class="layout">
      <CalendarCard />

      <div class="details">
        <ul class="schedule" v-reveal>
          <li v-for="s in config.schedule" :key="s.time">
            <span class="time">{{ s.time }}</span>
            <span class="dot" />
            <span>{{ s.title }}</span>
          </li>
        </ul>

        <div class="venue" v-reveal>
          <h4>{{ config.venue.name }}</h4>
          <p>{{ config.venue.address }}</p>
          <p v-if="config.venue.note" class="note">{{ config.venue.note }}</p>
        </div>

        <iframe class="map" :src="mapEmbed" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="婚宴地點地圖" v-reveal />

        <div class="actions" v-reveal>
          <a class="btn ghost" :href="mapLink" target="_blank" rel="noopener">開啟導航</a>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.schedule { list-style: none; display: inline-flex; flex-direction: column; gap: 10px; text-align: left; margin-bottom: 36px; }
.schedule li { display: flex; align-items: center; gap: 14px; letter-spacing: 0.1em; }
.time { font-family: var(--serif-en); font-size: 1.25rem; color: var(--primary); width: 56px; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--blush); }
.venue h4 { font-size: 1.2rem; letter-spacing: 0.15em; }
.venue p { color: var(--muted); }
.note { font-size: 0.85rem; margin-top: 4px; }
.map { width: 100%; height: 260px; border: 0; border-radius: var(--radius-md); margin: 24px 0; filter: saturate(0.7); }
.actions { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }

/* ── 平板、桌機：兩欄 ── */
@media (min-width: 768px) {
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 40px;
    align-items: center;
  }
  .layout :deep(.calendar) { margin: 0; width: 100%; }
  .map { height: 220px; margin: 20px 0; }
}
@media (min-width: 1200px) and (hover: hover) and (pointer: fine) {
  .layout { max-width: 960px; margin: 0 auto; gap: 72px; }
  .layout :deep(.calendar) { max-width: 420px; justify-self: end; padding: 36px 28px 32px; }
  .schedule li { font-size: 1.1rem; }
  .time { font-size: 1.5rem; width: 68px; }
  .venue h4 { font-size: 1.4rem; }
  .map { height: 260px; }
}
</style>
