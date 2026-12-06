<script setup>
import { ref } from 'vue'

defineProps({ src: String })
const audio = ref(null)
const playing = ref(false)
const available = ref(true)

function play() {
  audio.value?.play().then(() => (playing.value = true)).catch(() => {})
}
function toggle() {
  if (playing.value) {
    audio.value.pause()
    playing.value = false
  } else play()
}

// 讓父元件（App.vue）可以呼叫 play()，類似 Vue 2 的 this.$refs.xxx.method()
defineExpose({ play })
</script>

<template>
  <audio ref="audio" :src="src" loop preload="auto" @error="available = false" />
  <button v-if="available" class="music" :class="{ playing }" :aria-label="playing ? '暫停音樂' : '播放音樂'" @click="toggle">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z" />
    </svg>
  </button>
</template>

<style scoped>
.music {
  position: fixed; top: 16px; right: 16px; z-index: 50;
  width: 44px; height: 44px; border-radius: 50%;
  border: 1px solid var(--line); background: rgba(255, 253, 248, 0.9);
  color: var(--sage-dark); cursor: pointer;
  display: grid; place-items: center;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}
.music.playing svg { animation: spin 4s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
