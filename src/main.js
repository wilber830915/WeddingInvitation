import { createApp } from 'vue'
import App from './App.vue'
import './style.css'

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
