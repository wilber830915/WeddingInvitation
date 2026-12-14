import { createApp } from 'vue'
import App from './App.vue'
import './style.css'
import maps from './data/maps.json'
import { places, thumb, fortune, upcomingFortune } from './data/places.js'
import { preload, saveData } from './data/preload.js'

const app = createApp(App)

// v-reveal：元素捲進畫面時淡入（像 Vue 的自訂指令，用 IntersectionObserver 實作）
const io = new IntersectionObserver(
  (entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('revealed')
        io.unobserve(e.target)
      }
    })
  },
  { threshold: 0.15 },
)
app.directive('reveal', {
  mounted(el) {
    el.classList.add('reveal')
    io.observe(el)
  },
})

app.mount('#app')

// 頁面載入完就在背景先抓照片（客人還在看封面），抽籤、開地圖時就不用等
// 順序：這支籤 → 下一支籤 → 地圖 → 地點小縮圖 → 其他大圖（省流量模式不抓）
function preloadPhotos() {
  const all = Object.values(maps).flatMap((m) => m.layers)
  preload([...fortune.place.photos, ...upcomingFortune().place.photos])
  preload(all)
  preload(places.flatMap((p) => p.photos.map(thumb)))
  if (!saveData) preload(places.flatMap((p) => p.photos))
}
if (document.readyState === 'complete') preloadPhotos()
else window.addEventListener('load', preloadPhotos, { once: true })
