<!-- 會顯示「載入中」的圖片：照片還沒下載完時，先顯示流動的淡色底和轉圈圈，下載完再淡入
     - 用法跟 <img> 一樣：<LoadingImg :src="..." alt="..." class="..." />（class、style 會加在 img 上）
     - spinner=false：只顯示流動的底，不顯示轉圈圈（小縮圖用）
     - 換 src 時會重新顯示載入中 -->
<script setup>
import { ref, watch, onMounted, nextTick } from 'vue'

defineOptions({ inheritAttrs: false })
const props = defineProps({
  src: { type: String, required: true },
  alt: { type: String, default: '' },
  spinner: { type: Boolean, default: true },
})

const img = ref(null)
const loaded = ref(false)

// 瀏覽器快取裡已經有的圖，load 事件可能在掛上監聽前就發生了，要自己檢查一次
function check() {
  const el = img.value
  if (el?.complete && el.naturalWidth) loaded.value = true
}
watch(
  () => props.src,
  async () => {
    loaded.value = false
    await nextTick()
    check()
  },
)
onMounted(check)

defineExpose({ el: img })
</script>

<template>
  <span class="limg" :class="{ loaded }">
    <img ref="img" v-bind="$attrs" :src="src" :alt="alt" @load="loaded = true" @error="loaded = true" />
    <span v-if="spinner && !loaded" class="spin" role="status" aria-label="照片載入中" />
  </span>
</template>

<style scoped>
.limg {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  overflow: hidden;
}
.limg img { transition: opacity 0.45s ease; }
.limg:not(.loaded) img { opacity: 0; }

/* 載入中：淡淡的光從左往右流過去 */
.limg:not(.loaded)::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, #efeadf 30%, #f9f6ee 50%, #efeadf 70%);
  background-size: 250% 100%;
  animation: shimmer 1.3s linear infinite;
}
@keyframes shimmer {
  from { background-position: 100% 0; }
  to { background-position: -150% 0; }
}

/* 轉圈圈：網站的鼠尾草綠 */
.spin {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 34px;
  height: 34px;
  margin: -17px 0 0 -17px;
  border-radius: 50%;
  border: 3px solid rgba(94, 122, 90, 0.18);
  border-top-color: var(--sage-dark);
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
  .limg:not(.loaded)::before,
  .spin { animation-duration: 3s; }
}
</style>
