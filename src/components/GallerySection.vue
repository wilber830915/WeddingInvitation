<script setup>
import { ref, nextTick } from 'vue'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import FortuneDraw from './FortuneDraw.vue'
import MemoryMap from './MemoryMap.vue'
import { reducedMotion } from '../device.js'

gsap.registerPlugin(ScrollTrigger)

// 先抽籤；按「看其他的故事」（或「直接看地圖」）才出現地圖
const showMap = ref(false)
const mapWrap = ref(null)

async function explore() {
  if (!showMap.value) {
    showMap.value = true
    await nextTick()
    // 地圖插進來後，下面區塊的位置都變了，捲動動畫要重新量
    ScrollTrigger.refresh()
    if (!reducedMotion) gsap.fromTo(mapWrap.value, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out' })
  }
  mapWrap.value.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
}
</script>

<template>
  <section class="gallery">
    <h3 class="section-title" v-reveal>Our Moments</h3>
    <p class="section-sub" v-reveal>我們的故事</p>

    <!-- 抽籤：抽一支我們的故事 -->
    <FortuneDraw @explore="explore" />

    <!-- 我們的足跡：立體地圖（台灣 / 日本），點圖釘看照片和地點 -->
    <div v-if="showMap" ref="mapWrap" class="map-wrap">
      <MemoryMap />
    </div>
  </section>
</template>

<style scoped>
/* 地圖滿版：這個區塊不限制寬度、左右不留白（文字的留白由各元件自己處理） */
.gallery {
  max-width: none;
  padding-left: 0;
  padding-right: 0;
}
.map-wrap { padding-top: 72px; scroll-margin-top: 0; }
</style>
