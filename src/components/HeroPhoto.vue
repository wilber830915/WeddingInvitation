<!-- 桌機版：邀請文字旁的大照片。進場由下往上揭開，捲動時照片在框裡慢慢位移（視差） -->
<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import config from '../config.js'
import { reducedMotion } from '../device.js'

gsap.registerPlugin(ScrollTrigger)

const root = ref(null)
let ctx = null

onMounted(() => {
  if (reducedMotion) return
  ctx = gsap.context((self) => {
    const q = gsap.utils.selector(root.value)
    const frame = q('.frame')
    const img = q('img')
    const deco = q('.deco')

    // 揭開：遮罩由下往上打開，照片同時從放大縮回
    gsap
      .timeline({ scrollTrigger: { trigger: root.value, start: 'top 80%', once: true } })
      .fromTo(frame, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut' })
      .fromTo(img, { scale: 1.35 }, { scale: 1.12, duration: 1.8, ease: 'expo.out' }, 0.2)
      .fromTo(deco, { autoAlpha: 0, x: -24, y: 24 }, { autoAlpha: 1, x: 0, y: 0, duration: 1.2, ease: 'power3.out' }, 0.6)

    // 視差：照片在框裡往上移、外框裝飾往反方向移
    const scrub = { trigger: root.value, start: 'top bottom', end: 'bottom top', scrub: true }
    gsap.fromTo(img, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: scrub })
    gsap.to(deco, { y: -40, ease: 'none', scrollTrigger: { ...scrub } })
  }, root.value)
})
onBeforeUnmount(() => ctx?.revert())
</script>

<template>
  <div ref="root" class="hero-photo">
    <span class="deco" aria-hidden="true" />
    <figure class="frame">
      <img :src="config.heroPhoto.src" :alt="`${config.groom.name}與${config.bride.name}`" />
    </figure>
  </div>
</template>

<style scoped>
.hero-photo { position: relative; padding: 0 24px 24px 0; }
.deco {
  position: absolute;
  inset: 24px 0 0 24px;
  border: 1px solid var(--primary-soft);
  border-radius: var(--radius-sm);
}
.frame {
  position: relative;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  border-radius: var(--radius-sm);
  box-shadow: var(--shadow-lift);
}
.frame img { width: 100%; height: 100%; object-fit: cover; display: block; }
</style>
