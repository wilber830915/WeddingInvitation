import { createApp } from 'vue'
import App from './App.vue'
import './style.css'
import maps from './data/maps.json'
import { places, thumb, fortune, upcomingFortune } from './data/places.js'
import { preload, saveData } from './data/preload.js'
import { coverDone, collageDone } from './data/intro.js'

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

// 在背景先抓照片，抽籤、開地圖時就不用等
// - 開場時手機最忙：一開始只載開場拼貼的圖（IntroCollage.vue 掛上時自己排到最前面）
// - 其他照片等封面整個飄走、拼貼進場也播完，瀏覽器閒下來（requestIdleCallback）才開始，不跟開場動畫搶網路和解碼
// 順序：這支籤 → 下一支籤 → 地圖 → 地點小縮圖 → 其他大圖（省流量模式不抓）
function preloadPhotos() {
  const all = Object.values(maps).flatMap((m) => m.layers)
  preload([...fortune.place.photos, ...upcomingFortune().place.photos])
  preload(all)
  preload(places.flatMap((p) => p.photos.map(thumb)))
  if (!saveData) preload(places.flatMap((p) => p.photos))
}
// Safari 沒有 requestIdleCallback，改用 setTimeout
const whenIdle = (fn) => (window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 200))
Promise.all([coverDone.promise, collageDone.promise]).then(() => whenIdle(preloadPhotos))
