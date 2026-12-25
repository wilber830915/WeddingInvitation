<!-- 大圖檢視：點照片牆的照片打開。← → 切換、Esc 或點背景關閉 -->
<script setup>
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import { gsap } from 'gsap'
import { reducedMotion } from '../device.js'

const props = defineProps({
  photos: { type: Array, required: true },
  index: { type: Number, default: -1 }, // -1 = 關閉
})
const emit = defineEmits(['update:index'])

const isOpen = computed(() => props.index >= 0)
const photo = computed(() => props.photos[props.index])
const img = ref(null)
const closeBtn = ref(null)
let lastDir = 1

function close() {
  emit('update:index', -1)
}
function go(d) {
  lastDir = d
  emit('update:index', (props.index + d + props.photos.length) % props.photos.length)
}
function onKey(e) {
  if (e.key === 'Escape') close()
  else if (e.key === 'ArrowRight') go(1)
  else if (e.key === 'ArrowLeft') go(-1)
}

// 打開時鎖住背景捲動、監聽鍵盤
watch(isOpen, async (v) => {
  document.body.classList.toggle('locked', v)
  if (v) {
    window.addEventListener('keydown', onKey)
    await nextTick()
    closeBtn.value?.focus()
  } else {
    window.removeEventListener('keydown', onKey)
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  if (isOpen.value) document.body.classList.remove('locked')
})

// 切換照片：新照片從切換方向滑進來
watch(
  () => props.index,
  (i, prev) => {
    if (reducedMotion || i < 0 || prev < 0 || !img.value) return
    gsap.fromTo(img.value, { autoAlpha: 0, x: 60 * lastDir }, { autoAlpha: 1, x: 0, duration: 0.6, ease: 'power3.out' })
  },
  { flush: 'post' },
)

// 開關動畫（Vue Transition 交給 GSAP 處理）
function onEnter(el, done) {
  if (reducedMotion) return done()
  gsap
    .timeline({ onComplete: done })
    .fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, ease: 'power1.out' })
    .fromTo(el.querySelector('.stage'), { y: 40, scale: 0.94 }, { y: 0, scale: 1, duration: 0.7, ease: 'expo.out' }, 0)
}
function onLeave(el, done) {
  if (reducedMotion) return done()
  gsap
    .timeline({ onComplete: done })
    .to(el.querySelector('.stage'), { y: 24, scale: 0.97, duration: 0.3, ease: 'power2.in' })
    .to(el, { autoAlpha: 0, duration: 0.3 }, 0)
}
</script>

<template>
  <Teleport to="body">
    <Transition :css="false" @enter="onEnter" @leave="onLeave">
      <div v-if="isOpen" class="lightbox" role="dialog" aria-modal="true" aria-label="照片大圖" @click.self="close">
        <div class="stage" @click.self="close">
          <img ref="img" :src="photo.src" :alt="photo.caption || `照片 ${index + 1}`" />
          <p class="info">
            <span v-if="photo.caption">{{ photo.caption }} · </span>
            {{ String(index + 1).padStart(2, '0') }} / {{ String(photos.length).padStart(2, '0') }}
          </p>
        </div>
        <button ref="closeBtn" class="close" aria-label="關閉" @click="close">×</button>
        <button class="arrow prev" aria-label="上一張" @click="go(-1)">‹</button>
        <button class="arrow next" aria-label="下一張" @click="go(1)">›</button>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.lightbox {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: rgba(61, 86, 132, 0.88);
  backdrop-filter: blur(6px);
  display: grid;
  place-items: center;
  cursor: zoom-out;
}
.stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}
.stage img {
  max-width: 82vw;
  max-height: 82vh;
  object-fit: contain;
  border-radius: 4px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
  cursor: default;
}
.info {
  color: #f4f1e8;
  font-family: var(--serif-en);
  letter-spacing: 0.2em;
}
button {
  position: absolute;
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  border: 1px solid rgba(244, 241, 232, 0.4);
  background: rgba(255, 253, 248, 0.1);
  color: #f4f1e8;
  font-size: 2rem;
  line-height: 1;
  cursor: pointer;
  transition: background 0.2s, transform 0.2s;
}
button:hover { background: rgba(255, 253, 248, 0.25); transform: scale(1.06); }
.close { top: 28px; right: 32px; }
.arrow { top: 50%; margin-top: -28px; }
.prev { left: 32px; }
.next { right: 32px; }
</style>
