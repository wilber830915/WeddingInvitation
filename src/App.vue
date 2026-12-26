<script setup>
import { ref } from 'vue'
import CoverScreen from './components/CoverScreen.vue'
import IntroCollage from './components/IntroCollage.vue'
import HeroSection from './components/HeroSection.vue'
import CountdownSection from './components/CountdownSection.vue'
import GallerySection from './components/GallerySection.vue'
import EventInfo from './components/EventInfo.vue'
import MusicToggle from './components/MusicToggle.vue'
import FloralDivider from './components/FloralDivider.vue'
import config from './config.js'
import { coverDone } from './data/intro.js'

const opened = ref(false)
const coverVisible = ref(true)
const music = ref(null)

document.body.classList.add('locked')

// 重新整理時瀏覽器預設會捲回上次的位置；喜帖每次都從封面開始，進去後要從最上面看起
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
window.scrollTo(0, 0)

// 瀏覽器規定要使用者互動後才能播音樂，所以在「拉開緞帶」的瞬間就播放
function playMusic() {
  music.value?.play()
}
// 盒蓋掀起時：解除捲動鎖定、啟動開場動畫
function openInvitation() {
  window.scrollTo(0, 0)
  opened.value = true
  document.body.classList.remove('locked')
}
// 緞帶整個飄走：移除封面，通知 main.js（拼貼進場也播完後，才在背景抓其他照片）
function closeCover() {
  coverVisible.value = false
  coverDone.resolve()
}
</script>

<template>
  <!-- 緞帶解開 → 盒蓋掀起（開場動畫同步開始）→ 動畫結束後移除封面 -->
  <CoverScreen
    v-if="coverVisible"
    @pulled="playMusic"
    @open="openInvitation"
    @done="closeCover"
  />
  <MusicToggle ref="music" :src="config.music" />

  <IntroCollage :active="opened" />

  <main>
    <HeroSection />
    <FloralDivider />
    <CountdownSection />
    <FloralDivider />
    <GallerySection />
    <FloralDivider />
    <EventInfo />
    <footer>
      <img class="bouquet" :src="'decor/hydrangea.webp'" alt="" v-reveal />
      <p class="thanks">Thank you</p>
      <p>{{ config.groom.name }} &amp; {{ config.bride.name }} 敬邀</p>
    </footer>
  </main>
</template>

<style scoped>
footer {
  text-align: center;
  padding: 48px 24px 80px;
  color: var(--muted);
  font-size: 0.9rem;
  letter-spacing: 0.2em;
}
.bouquet { display: block; width: min(44vw, 180px); margin: 0 auto 8px; mix-blend-mode: multiply; }
.thanks {
  font-family: var(--serif-en);
  font-style: italic;
  font-size: 2rem;
  color: var(--primary);
  letter-spacing: 0;
}
</style>
