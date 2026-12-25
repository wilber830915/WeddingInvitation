<!-- 我們的足跡：傾斜的立體地圖（台灣 / 日本切換），點 Q 版圖釘或地點清單，照片從圖釘飛出來置中顯示
     - 海是一塊圓角的海圖面板（內側白色細框），雲、雲影、波光都裁在面板裡
     - 桌機：地圖置中放大，直接點圖釘
     - 照片視窗只有照片和地點，故事說明放在籤筒（FortuneDraw.vue）的籤詩上
     - 手機、平板：地圖下面一排可以左右滑的地點卡片，滑到哪張、地圖上那根圖釘就亮起來，點卡片看照片
     - 地形：scripts/make-maps.mjs 產生的 7 層等高線圖，用 CSS 3D 疊起來
     - 資料：src/data/mountains.json（照片 → 地點名稱、地點的座標、標高、在哪張地圖）
     - 捲到這裡時地形從平的慢慢隆起、圖釘一個個落下；切換地圖時翻面換圖再隆起一次（GSAP）
     - 照片打開時地圖不能操作，按 ×（或 Esc）關閉，照片會縮回圖釘 -->
<script setup>
import { ref, shallowRef, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import maps from '../data/maps.json'
import { places, baiyueCount, STEP, thumb } from '../data/places.js'
import { device, reducedMotion } from '../device.js'
import LoadingImg from './LoadingImg.vue'
import CloudSky from './CloudSky.vue'
import { priority } from '../data/preload.js'

gsap.registerPlugin(ScrollTrigger)

// 距離小於這麼多度的地點合併成同一個圖釘，免得疊在一起（0.01 度約 1 公里）
const CLUSTER = { mobile: 0.09, tablet: 0.06, desktop: 0.05 }

// 每張地圖各自的地點，由北到南排（切換「下一個」時沿著地圖往南走）
const regions = Object.entries(maps)
  .map(([id, m]) => ({ id, ...m, places: places.filter((p) => p.region === id).sort((a, b) => b.lat - a.lat) }))
  .filter((r) => r.places.length)
const region = shallowRef(regions[0])

// 靠很近的地點合成一個圖釘（以第一個為中心）；地圖越小，合併的範圍越大
function buildClusters(list, radius) {
  const out = []
  for (const p of list) {
    const c = out.find((c) => Math.hypot(c.lat - p.lat, c.lon - p.lon) < radius)
    if (c) c.items.push(p)
    else out.push({ lat: p.lat, lon: p.lon, items: [p] })
  }
  for (const c of out) {
    c.items.sort((a, b) => (b.elevation || 0) - (a.elevation || 0))
    c.top = c.items[0] // 圖釘的位置、高度、圖案用群裡最高的那個
  }
  return out
}
const clusters = computed(() => buildClusters(region.value.places, CLUSTER[device.value]))
const clusterOf = (p) => clusters.value.find((c) => c.items.includes(p))

// 清單、照片視窗用的小縮圖（npm run photos 會產生）
const elevText = (p) => [p.elevation && `${p.elevation.toLocaleString()} m`, p.note].filter(Boolean).join(' · ')

// ── 清單 ↔ 圖釘連動：滑過（或手機滑到）哪個地點，它的圖釘就跳起來 ──
const hot = shallowRef(null)
const hotCluster = computed(() => (hot.value ? clusterOf(hot.value) : null))

// 手機、平板：地點卡片橫向滑動，最靠近正中間的那張就是目前的地點
const strip = ref(null)
let stripRaf = 0
function onStrip() {
  if (stripRaf || device.value === 'desktop') return
  stripRaf = requestAnimationFrame(() => {
    stripRaf = 0
    const el = strip.value
    if (!el) return
    const mid = el.scrollLeft + el.clientWidth / 2
    let best = null
    let bestD = Infinity
    for (const card of el.children) {
      const d = Math.abs(card.offsetLeft + card.offsetWidth / 2 - mid)
      if (d < bestD) [best, bestD] = [card, d]
    }
    if (best) hot.value = list.value[+best.dataset.i]
  })
}
// 把某個地點的卡片滑到正中間（關掉照片時，停在剛剛看的那個地點）
function centerCard(p) {
  const el = strip.value
  const card = el?.children[list.value.indexOf(p)]
  if (!card || device.value === 'desktop') return
  el.scrollTo({ left: card.offsetLeft + card.offsetWidth / 2 - el.clientWidth / 2, behavior: reducedMotion ? 'auto' : 'smooth' })
}

// ── 切換地圖 ──
let dir = 1 // 翻面方向：往右邊的分頁翻 = 1
function switchRegion(r) {
  if (r === region.value || open.value) return
  dir = regions.indexOf(r) > regions.indexOf(region.value) ? 1 : -1
  region.value = r
  hot.value = null
}

// ── 照片視窗 ──
const open = ref(false)
const current = shallowRef(places[0])
const photoIdx = ref(0)
const activeCluster = computed(() => (open.value ? clusterOf(current.value) : null))
const list = computed(() => region.value.places)
const index = computed(() => list.value.indexOf(current.value))
// 淺海、浪花的遮罩（陸地的形狀）：直接寫在元素上，網址才會照頁面的位置找圖（寫進 CSS 變數會變成照 CSS 檔的位置找）
const landMask = computed(() => {
  const url = `url(${region.value.layers[0]})`
  return { maskImage: url, WebkitMaskImage: url }
})
const metaText = computed(() => {
  const p = current.value
  return [p.elevation && `${p.elevation.toLocaleString()} m`, p.baiyue && '百岳', p.note].filter(Boolean).join(' · ')
})

const root = ref(null)
const shot = ref(null)
const closeBtn = ref(null)

function openPlace(p) {
  priority(p.photos) // 還沒預先載到的話，插隊先載這個地點的照片
  burst(p)
  current.value = p
  hot.value = p
  photoIdx.value = 0
  open.value = true
}
function select(p) {
  if (p === current.value) return
  current.value = p
  photoIdx.value = 0
}
function step(d) {
  select(list.value[(index.value + d + list.value.length) % list.value.length])
}
function close() {
  open.value = false
  hot.value = current.value
  centerCard(current.value)
}
function onKey(e) {
  if (e.key === 'Escape') close()
  else if (e.key === 'ArrowRight') step(1)
  else if (e.key === 'ArrowLeft') step(-1)
}

// 開著的時候：鎖住背景捲動、監聽鍵盤
watch(open, async (v) => {
  document.body.classList.toggle('locked', v)
  if (v) {
    window.addEventListener('keydown', onKey)
    await nextTick()
    closeBtn.value?.focus()
  } else {
    window.removeEventListener('keydown', onKey)
  }
})

// 換地點 / 換照片：照片淡入
watch([current, photoIdx], () => {
  if (reducedMotion || !open.value || !shot.value) return
  gsap.fromTo(shot.value.$el, { autoAlpha: 0, scale: 1.04 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'power2.out' })
}, { flush: 'post' })

// ── 動畫 ──
// 地點所在的那根圖釘（同一群的地點共用一根）
function pinOf(p) {
  const name = clusterOf(p)?.top.name
  return [...(root.value?.querySelectorAll('.pin') ?? [])].find((el) => el.dataset.name === name)
}
// 點擊時圖釘冒出一圈光
function burst(p) {
  const ring = pinOf(p)?.querySelector('.burst')
  if (reducedMotion || !ring) return
  gsap.fromTo(ring, { scale: 0.4, autoAlpha: 0.9 }, { scale: 3.2, autoAlpha: 0, duration: 0.7, ease: 'power2.out' })
}
// 地點清單一筆一筆浮上來
function showList(delay = 0) {
  const spots = root.value?.querySelectorAll('.spot')
  if (reducedMotion || !spots?.length) return // 桌機沒有地點卡片
  gsap.fromTo(
    spots,
    { autoAlpha: 0, y: 18 },
    { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.025, delay, overwrite: true },
  )
}
watch(region, async () => {
  await nextTick()
  if (strip.value) strip.value.scrollLeft = 0
  showList(0.35)
})

// 地形先壓平、等高線和圖釘藏起來
function prepRise(scene) {
  gsap.set(scene.querySelector('.board'), { '--rise': 0 })
  gsap.set(scene.querySelectorAll('.layer'), { autoAlpha: 0, '--fall': '90px' })
  gsap.set(scene.querySelectorAll('.pin, .pin-shadow'), { autoAlpha: 0 })
}
// 等高線從空中一層一層落下疊起來（由低到高）→ 地形隆起 → 圖釘一個個落下
// fly：第一次出現時，鏡頭從高空往下拉（先從正上方俯看、地圖很小，再拉近、傾斜成立體）
function playRise(scene, delay = 0, fly = false) {
  const q = gsap.utils.selector(scene)
  const tl = gsap.timeline({ delay })
  const t = fly ? 0.5 : 0 // 鏡頭下降時，等高線晚一點開始疊
  if (fly) {
    tl.fromTo(q('.board'), { '--cam-rx': '0deg', '--cam-s': 0.42 }, { '--cam-rx': '42deg', '--cam-s': 1, duration: 1.8, ease: 'power3.inOut' }, 0)
    partClouds(tl)
  }
  return tl
    .to(q('.layer.base'), { autoAlpha: 1, '--fall': '0px', duration: 0.5, ease: 'power2.out' }, t)
    .to(q('.layer:not(.base)'), { autoAlpha: 1, '--fall': '0px', duration: 0.6, ease: 'back.out(1.4)', stagger: 0.14 }, t + 0.15)
    .to(q('.board'), { '--rise': 1, duration: 1.4, ease: 'power3.out' }, t + 0.3)
    .fromTo(q('.pin .drop'), { y: -60 }, { y: 0, duration: 0.8, ease: 'bounce.out', stagger: 0.05 }, t + 1.2)
    .to(q('.pin'), { autoAlpha: 1, duration: 0.15, stagger: 0.05 }, t + 1.2)
    .to(q('.pin-shadow'), { autoAlpha: 1, duration: 0.4, stagger: 0.05 }, t + 1.4)
}

// 整片雲從正中央裂成 5 朵、往四面八方散開（約 3.6 秒），露出海面；散完把雲拿掉
const parted = ref(false)
const sky = ref(null)
function partClouds(tl) {
  if (!sky.value) return
  const o = { p: 0 }
  tl.to(o, { p: 1, duration: 3.6, ease: 'none', onUpdate: () => sky.value?.draw(o.p) }, 0.15)
    .call(() => (parted.value = true))
}

// 切換地圖：舊的翻走、新的翻進來，再隆起一次
function sceneLeave(el, done) {
  if (reducedMotion) return done()
  gsap.to(el, { autoAlpha: 0, rotationY: -35 * dir, x: -80 * dir, transformPerspective: 1200, duration: 0.45, ease: 'power2.in', onComplete: done })
}
function sceneEnter(el, done) {
  if (reducedMotion) return done()
  prepRise(el)
  gsap.fromTo(
    el,
    { autoAlpha: 0, rotationY: 35 * dir, x: 80 * dir, transformPerspective: 1200 },
    { autoAlpha: 1, rotationY: 0, x: 0, duration: 0.6, ease: 'power3.out', onComplete: done },
  )
  playRise(el, 0.2)
}

// 目前這個地點的圖釘在畫面上的中心點，相對畫面正中央的位移
function pinOffset() {
  const head = pinOf(current.value)?.querySelector('.head')
  if (!head) return { x: 0, y: 0 }
  const r = head.getBoundingClientRect()
  return { x: r.left + r.width / 2 - window.innerWidth / 2, y: r.top + r.height / 2 - window.innerHeight / 2 }
}

// 照片從圖釘飛到正中央彈開；關閉時縮回圖釘
function onEnter(el, done) {
  if (reducedMotion) return done()
  const o = pinOffset()
  gsap
    .timeline({ onComplete: done })
    .fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35, ease: 'power1.out' })
    .fromTo(
      el.querySelector('.mm-card'),
      { x: o.x, y: o.y, scale: 0.06, rotation: -12 },
      { x: 0, y: 0, scale: 1, rotation: 0, duration: 0.75, ease: 'back.out(1.5)' },
      0,
    )
}
function onLeave(el, done) {
  if (reducedMotion) return done()
  const o = pinOffset()
  gsap
    .timeline({ onComplete: done })
    .to(el.querySelector('.mm-card'), { x: o.x, y: o.y, scale: 0.06, rotation: 10, duration: 0.5, ease: 'power3.in' })
    .to(el, { autoAlpha: 0, duration: 0.3 }, 0.2)
}

let ctx = null
onMounted(() => {
  if (reducedMotion) return
  ctx = gsap.context((self) => {
    // 捲進畫面才開始第一次隆起
    const scene = root.value.querySelector('.scene')
    prepRise(scene)
    const spots = root.value.querySelectorAll('.spot')
    if (spots.length) gsap.set(spots, { autoAlpha: 0 })
    ScrollTrigger.create({
      trigger: root.value.querySelector('.stage'),
      start: 'top 70%',
      once: true,
      onEnter: () => {
        playRise(root.value.querySelector('.scene'), 0, true)
        showList(1.6)
      },
    })

    // 桌機：滑鼠在地圖上移動時，地圖跟著微微轉動
    if (device.value === 'desktop') {
      const area = root.value.querySelector('.map')
      const tilt = (x, z) =>
        gsap.to(root.value.querySelector('.board'), { '--tilt-x': x, '--tilt-z': z, duration: 1, ease: 'power3', overwrite: 'auto' })
      const onMove = (e) => {
        // 滑鼠在圖釘上時地圖先不動，不然圖釘會從游標下面滑走、點不到
        if (e.target.closest?.('.pin')) return
        const r = area.getBoundingClientRect()
        tilt(((e.clientY - r.top) / r.height - 0.5) * -6, ((e.clientX - r.left) / r.width - 0.5) * 6)
      }
      const onLeaveMap = () => tilt(0, 0)
      area.addEventListener('mousemove', onMove)
      area.addEventListener('mouseleave', onLeaveMap)
      self.add(() => () => {
        area.removeEventListener('mousemove', onMove)
        area.removeEventListener('mouseleave', onLeaveMap)
      })
    }
  }, root.value)
})
onBeforeUnmount(() => {
  ctx?.revert()
  cancelAnimationFrame(stripRaf)
  window.removeEventListener('keydown', onKey)
  if (open.value) document.body.classList.remove('locked')
})
</script>

<template>
  <div ref="root" class="peaks">
    <div class="intro">
      <p class="count" v-reveal>
        <strong>{{ baiyueCount }}</strong> 座百岳・<strong>{{ places.length }}</strong> 個回憶
      </p>
      <p class="tip" v-reveal>
        {{ device === 'desktop' ? '點地圖上的圖釘，看看我們一起去過的地方' : '左右滑動下面的卡片，點一下看照片' }}
      </p>

      <!-- 地圖切換 -->
      <div v-if="regions.length > 1" class="tabs" role="tablist" aria-label="選擇地圖" v-reveal>
        <button
          v-for="r in regions"
          :key="r.id"
          role="tab"
          :aria-selected="r === region"
          :class="{ on: r === region }"
          @click="switchRegion(r)"
        >{{ r.name }}<span>{{ r.places.length }}</span></button>
      </div>
    </div>

    <div class="stage" :class="region.id">
    <div class="sea-glint" aria-hidden="true" />
    <div class="map">
    <Transition :css="false" mode="out-in" @leave="sceneLeave" @enter="sceneEnter">
      <div
        :key="region.id"
        class="scene"
        :class="{ wide: region.height < region.width }"
        :style="{ '--ratio': region.height / region.width }"
      >
        <div class="board" :style="{ '--step': STEP + 'px' }">
          <!-- 島周圍的淺海（淡藍光暈）和浪花（白色細邊），在最底下 -->
          <div class="layer base shallows" :style="{ '--z': '-14px', ...landMask }" />
          <div class="layer base shallows surf" :style="{ '--z': '-12px', ...landMask }" />
          <!-- 陸地的厚度：同一張陸地圖往下疊幾層，調暗 -->
          <img v-for="k in 4" :key="'base' + k" class="layer base" :src="region.layers[0]" alt="" :style="{ '--z': -k * 2.5 + 'px' }" />
          <!-- 等高線：越高的層抬越高 -->
          <img
            v-for="(src, i) in region.layers"
            :key="src"
            class="layer"
            :src="src"
            :alt="i === 0 ? `${region.name}地圖` : ''"
            :style="{ '--z': `calc(var(--step) * ${i} * var(--rise))` }"
          />
          <!-- 鏡頭從高空降下時穿過的雲（平常看不到） -->

          <!-- 圖釘：影子貼在地上，圖釘本身反向轉回來，永遠直立面對畫面 -->
          <template v-for="(c, ci) in clusters" :key="c.top.name">
            <span
              class="pin-shadow"
              :style="{ left: c.top.x + '%', top: c.top.y + '%', '--z': `calc(${c.top.z}px * var(--rise) + 0.5px)` }"
            />
            <div
              class="pin"
              :data-name="c.top.name"
              :class="[c.top.icon || 'mountain', { active: c === activeCluster, hot: c === hotCluster, noted: c.top.note }]"
              :style="{ left: c.top.x + '%', top: c.top.y + '%', '--z': `calc(${c.top.z}px * var(--rise))`, '--i': ci }"
            >
              <span class="burst" />
              <div class="drop">
                <button
                  class="head"
                  :aria-label="`看${c.items.map((p) => p.name).join('、')}的照片`"
                  @click="openPlace(c.top)"
                  @mouseenter="hot = c.top"
                  @mouseleave="hot = null"
                >
                  <svg viewBox="0 0 32 40" aria-hidden="true">
                    <path class="body" d="M16 38 C 16 38, 3 24, 3 15 A 13 13 0 0 1 29 15 C 29 24, 16 38, 16 38 Z" />
                    <circle class="face" cx="16" cy="15" r="9" />
                    <!-- 愛心 -->
                    <path v-if="c.top.icon === 'heart'" class="heart" d="M16 20.5 C 11 17, 10.5 14.5, 11.5 12.8 C 12.6 11, 15 11.4, 16 13.2 C 17 11.4, 19.4 11, 20.5 12.8 C 21.5 14.5, 21 17, 16 20.5 Z" />
                    <!-- 一般地點：小星星 -->
                    <path v-else-if="c.top.icon === 'place'" class="star" d="M16 9.6 L 17.6 13.4 L 21.6 13.7 L 18.5 16.3 L 19.5 20.3 L 16 18.1 L 12.5 20.3 L 13.5 16.3 L 10.4 13.7 L 14.4 13.4 Z" />
                    <!-- 小山 + 山頂積雪 -->
                    <template v-else>
                      <path class="mtn" d="M9.5 19.5 L 14.5 11.5 L 17 15 L 18.5 13 L 22.5 19.5 Z" />
                      <path class="snow" d="M13.1 13.7 L 14.5 11.5 L 16 13.6 L 15 13 L 14.2 13.9 Z" />
                    </template>
                  </svg>
                  <span v-if="c.items.length > 1" class="n">{{ c.items.length }}</span>
                </button>
              </div>
              <span class="label">
                {{ c.top.name }}<template v-if="c.top.note">・{{ c.top.note }}</template><template v-if="c.items.length > 1"> 等 {{ c.items.length }} 處</template>
              </span>
            </div>
          </template>
        </div>
      </div>
    </Transition>
    </div>

    <!-- 第一次出現時蓋住地圖的整片雲，散開後就拿掉 -->
    <CloudSky v-if="!reducedMotion && !parted" ref="sky" />

    <!-- 手機、平板：地圖下面的橫向地點卡片（圖釘太小不好點，用卡片選）；桌機直接點圖釘 -->
    <div v-if="device !== 'desktop'" class="places-wrap">
      <p class="places-head">{{ region.name }}・由北到南 <span>{{ list.length }}</span></p>
      <ol :key="region.id" ref="strip" class="places" @scroll.passive="onStrip">
        <li v-for="(p, i) in list" :key="p.name" :data-i="i">
          <button
            class="spot"
            :class="{ hot: hotCluster && hotCluster.items.includes(p) }"
            @click="openPlace(p)"
            @mouseenter="hot = p"
            @mouseleave="hot = null"
          >
            <LoadingImg class="main" :src="thumb(p.photos[0])" :spinner="false" loading="lazy" decoding="async" />
            <span class="no">{{ String(i + 1).padStart(2, '0') }}</span>
            <span class="nm">{{ p.name }}</span>
            <span class="el">{{ elevText(p) }}<template v-if="p.photos.length > 1"> · {{ p.photos.length }} 張</template></span>
          </button>
        </li>
      </ol>
    </div>
    </div>

    <!-- 照片視窗：從圖釘飛出來，按 × 才關閉 -->
    <Teleport to="body">
      <Transition :css="false" @enter="onEnter" @leave="onLeave">
        <div v-if="open" class="mm" role="dialog" aria-modal="true" :aria-label="current.name">
          <div class="mm-card">
            <button ref="closeBtn" class="mm-x" aria-label="關閉" @click="close">×</button>

            <!-- 同一個圖釘有好幾個地點時，可以切換 -->
            <div v-if="clusterOf(current)?.items.length > 1" class="chips">
              <button
                v-for="p in clusterOf(current).items"
                :key="p.name"
                :class="{ on: p === current }"
                @click="select(p)"
              >{{ p.name }}</button>
            </div>

            <figure class="frame">
              <!-- 照片還沒載好時顯示載入動畫 -->
              <LoadingImg ref="shot" class="main" :src="current.photos[photoIdx]" :alt="current.name" />
            </figure>

            <div v-if="current.photos.length > 1" class="thumbs">
              <button
                v-for="(src, i) in current.photos"
                :key="src"
                :class="{ on: i === photoIdx }"
                :aria-label="`第 ${i + 1} 張`"
                @click="photoIdx = i"
              ><img :src="thumb(src)" alt="" /></button>
            </div>

            <div class="meta">
              <button class="arrow" aria-label="上一個地點" @click="step(-1)">‹</button>
              <div>
                <h4>{{ current.name }}</h4>
                <p v-if="metaText">{{ metaText }}</p>
              </div>
              <button class="arrow" aria-label="下一個地點" @click="step(1)">›</button>
            </div>
            <p class="idx">{{ region.name }} {{ String(index + 1).padStart(2, '0') }} / {{ String(list.length).padStart(2, '0') }}</p>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
/* 滿版：寬度跟著整個畫面；傾斜的地圖超出畫面的部分左右裁掉，否則手機整頁可以被往旁邊拖 */
.peaks { overflow-x: clip; overflow-y: visible; }
.intro { padding: 0 24px; }
.count { color: var(--muted); letter-spacing: 0.15em; margin-top: -12px; }
.count strong { font-family: var(--serif-en); font-size: 1.6rem; color: var(--primary); font-weight: 600; margin: 0 4px; }
.tip { font-size: 0.8rem; letter-spacing: 0.2em; color: var(--muted); opacity: 0.8; }

/* ── 地圖切換 ── */
.tabs {
  display: inline-flex;
  gap: 4px;
  margin-top: 18px;
  padding: 4px;
  border-radius: var(--radius-pill);
  background: #fff;
  border: 1px solid var(--line);
  box-shadow: 0 4px 14px rgba(61, 86, 132, 0.08);
  position: relative;
  z-index: 2;
}
.tabs button {
  font: inherit;
  font-size: 0.95rem;
  letter-spacing: 0.2em;
  padding: 6px 18px 6px 22px;
  border: 0;
  border-radius: var(--radius-pill);
  background: none;
  color: var(--muted);
  cursor: pointer;
  transition: background 0.3s, color 0.3s;
}
.tabs button span { font-family: var(--serif-en); font-size: 0.8rem; letter-spacing: 0; margin-left: 6px; opacity: 0.7; }
.tabs button.on { background: var(--primary); color: #fff; }

/* ── 舞台：海洋是整塊背景，沒有外框，往四周淡進頁面的米白 ── */
/* 海是一塊有圓角的「海圖」面板，邊緣乾淨（不往米白暈開，暈開的地方藍混米白會變灰、看起來髒）；
   內側一圈白色細框，呼應封面的框。雲、雲影、波光都裁在同一個圓角裡（--sea-clip） */
.stage {
  --sea-x: 50%;
  --sea-y: 40%;
  --sea-r: 22px;
  --sea-clip: inset(0 round var(--sea-r));
  position: relative;
  isolation: isolate; /* 讓海洋背景（z-index: -1）留在舞台裡，不會跑到頁面底下 */
  width: calc(100% - 20px);
  max-width: 1240px;
  margin: 12px auto 0;
  padding: 24px 0 18px;
  /* 地圖（例如日本）超出面板的部分裁掉，圓角也一起裁；陰影放在舞台本身才不會被裁到 */
  border-radius: var(--sea-r);
  box-shadow: var(--shadow-lift);
  overflow: hidden;
  overflow: clip;
}
.stage::before,
.stage::after,
.sea-glint {
  content: '';
  position: absolute;
  z-index: -1;
  pointer-events: none;
}
.stage::before {
  inset: 0;
  border-radius: var(--sea-r);
  /* 島附近亮一點，往外慢慢變深 */
  background: radial-gradient(ellipse 75% 60% at var(--sea-x) var(--sea-y), #3580d9 0%, #2c6fd2 55%, #2560c9 100%);
}
/* 內側白色細框 */
.stage::after {
  inset: 10px;
  border-radius: calc(var(--sea-r) - 8px);
  border: 1px solid rgba(255, 255, 255, 0.32);
}
/* 海面上少量白色細碎波光：兩層大小不同的圖樣錯開，慢慢閃 */
.sea-glint {
  inset: 0;
  clip-path: var(--sea-clip);
  background-image:
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='150' height='150'%3E%3Cg fill='white'%3E%3Crect x='14' y='22' width='9' height='1.4' rx='.7' opacity='.7'/%3E%3Crect x='96' y='12' width='5' height='1.2' rx='.6' opacity='.5'/%3E%3Crect x='62' y='70' width='11' height='1.5' rx='.75' opacity='.6'/%3E%3Crect x='124' y='96' width='6' height='1.2' rx='.6' opacity='.55'/%3E%3Crect x='30' y='118' width='7' height='1.3' rx='.65' opacity='.5'/%3E%3C/g%3E%3C/svg%3E"),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='97' height='97'%3E%3Cg fill='white'%3E%3Crect x='40' y='30' width='6' height='1.2' rx='.6' opacity='.6'/%3E%3Crect x='8' y='74' width='8' height='1.3' rx='.65' opacity='.45'/%3E%3Crect x='76' y='60' width='4' height='1' rx='.5' opacity='.55'/%3E%3C/g%3E%3C/svg%3E");
  background-size: 150px 150px, 97px 97px;
  background-position: 0 0, 41px 23px;
  opacity: 0.5;
  animation: glint 4.5s ease-in-out infinite alternate;
}
@keyframes glint {
  from { opacity: 0.3; background-position: 0 0, 41px 23px; }
  to { opacity: 0.6; background-position: 6px 2px, 35px 25px; }
}

/* ── 地圖：外層給透視，內層 board 傾斜 ── */
.map { position: relative; }
.scene {
  /* 地圖寬度：手機台灣撐滿畫面寬，日本是橫的，再寬一點 */
  --bw: min(94vw, 420px);
  --rz0: 0deg; /* 手機不旋轉，只往前傾 */
  perspective: 1400px;
  display: grid;
  place-items: center;
  /* 傾斜後實際看起來的高度比原圖矮，用負邊界把多出來的空白收掉 */
  margin: calc(var(--bw) * var(--ratio) * -0.1) auto calc(var(--bw) * var(--ratio) * -0.08);
}
.scene.wide { --bw: 96vw; margin-top: 8px; margin-bottom: 0; }
.board {
  --rise: 1;
  --tilt-x: 0;
  --tilt-z: 0;
  --cam-rx: 42deg; /* 鏡頭傾斜角度：0 = 從正上方往下看 */
  --cam-s: 1; /* 鏡頭遠近：越小越像從高空看 */
  --rx: calc(var(--cam-rx) + var(--tilt-x) * 1deg);
  --rz: calc(var(--rz0) + var(--tilt-z) * 1deg);
  position: relative;
  width: var(--bw);
  height: calc(var(--bw) * var(--ratio));
  transform-style: preserve-3d;
  transform: scale(var(--cam-s)) rotateX(var(--rx)) rotateZ(var(--rz));
}
/* 立體地圖底下的柔和陰影，讓島看起來浮在海上 */
.board::before {
  content: '';
  position: absolute;
  inset: 6% 10%;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgba(60, 100, 110, 0.18), transparent);
  transform: translateZ(-12px);
  filter: blur(12px);
}
.layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transform: translateZ(calc(var(--z) + var(--fall, 0px))); /* --fall：從空中落下前的高度 */
  filter: drop-shadow(0 1px 1px rgba(45, 60, 80, 0.35));
  pointer-events: none;
  user-select: none;
}
/* 地圖側邊（厚度）：像紙板切面的淺米褐色，不要太黑 */
.layer.base { filter: brightness(0.8) sepia(0.25) saturate(0.9); }
/* 島周圍的淺海和浪花：照陸地的形狀（用陸地圖當遮罩），放大一點、模糊，墊在島的下面
   （透明度寫在顏色裡：進場動畫會把 .layer 的 opacity 設成 1） */
.layer.shallows {
  background: rgba(178, 226, 244, 0.85);
  -webkit-mask-size: 100% 100%;
  mask-size: 100% 100%;
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  scale: 1.05;
  filter: blur(9px);
}
.layer.shallows.surf {
  background: rgba(255, 255, 255, 0.75);
  scale: 1.014;
  filter: blur(1.5px);
}

/* ── Q 版圖釘 ── */
.pin-shadow {
  position: absolute;
  width: 14px;
  height: 7px;
  margin: -3.5px 0 0 -7px;
  border-radius: 50%;
  background: rgba(30, 50, 90, 0.28);
  filter: blur(1.5px);
  transform: translateZ(var(--z));
  pointer-events: none;
}
.pin {
  --pin: 22px;
  position: absolute;
  width: 0;
  height: 0;
  transform-style: preserve-3d;
  transform: translateZ(var(--z)) rotateZ(calc(var(--rz) * -1)) rotateX(calc(var(--rx) * -1));
}
.drop { position: absolute; left: 0; bottom: 0; }
.head {
  position: absolute;
  left: calc(var(--pin) / -2);
  bottom: 0;
  width: var(--pin);
  height: calc(var(--pin) * 1.25);
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  transform-origin: 50% 100%;
  /* 輕輕上下浮動，每顆錯開一點 */
  animation: bob 2.6s ease-in-out infinite;
  animation-delay: calc(var(--i) * -0.37s);
  transition: scale 0.25s cubic-bezier(0.34, 1.8, 0.64, 1);
}
/* 手指比較粗：實際可點範圍放大 */
.head::before { content: ''; position: absolute; inset: -8px; }
.head svg { width: 100%; height: 100%; display: block; overflow: visible; filter: drop-shadow(0 2px 3px rgba(61, 86, 132, 0.3)); }
.body { fill: var(--blush); stroke: #fff; stroke-width: 2.5; }
.face { fill: #fffdf8; }
.mtn { fill: var(--primary); }
.snow { fill: #fff; }
.heart { fill: #e0706a; }
.star { fill: #e3b14f; }
.heart .body { fill: #e58f8a; }
.place .body { fill: var(--primary-soft); }
.head:hover,
.hot .head { scale: 1.35; }
.hot .head { animation-play-state: paused; }
.head:focus-visible { outline: none; }
.head:focus-visible svg { filter: drop-shadow(0 0 0 2px var(--primary)); }
.n {
  position: absolute;
  top: -5px;
  right: -7px;
  min-width: 16px;
  height: 16px;
  padding: 0 3px;
  border-radius: var(--radius-pill);
  background: var(--primary);
  border: 1.5px solid #fff;
  color: #fff;
  font-family: var(--serif-en);
  font-size: 0.62rem;
  font-weight: 600;
  line-height: 13px;
}
@keyframes bob {
  0%, 100% { translate: 0 0; }
  50% { translate: 0 -4px; }
}
/* 點擊時冒出的光圈 */
.burst {
  position: absolute;
  left: -14px;
  bottom: 6px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2px solid var(--blush);
  opacity: 0;
  pointer-events: none;
}
.label {
  position: absolute;
  bottom: calc(var(--pin) * 1.25 + 8px);
  left: 0;
  translate: -50% 0;
  white-space: nowrap;
  font-size: 0.75rem;
  letter-spacing: 0.1em;
  color: var(--ink);
  background: rgba(255, 253, 248, 0.95);
  padding: 2px 10px;
  border-radius: var(--radius-pill);
  box-shadow: 0 2px 8px rgba(61, 86, 132, 0.15);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s;
}
/* 有說明（例如求婚）的地點，標籤一直顯示 */
.pin:hover .label,
.hot .label,
.noted .label { opacity: 1; }
.noted .label { color: var(--rose); }

/* ── 地點清單（手機、平板：橫向卡片） ── */
.places-wrap { margin-top: 8px; }
.places-head {
  font-size: 0.8rem;
  letter-spacing: 0.25em;
  /* 壓在深藍的海上：白字加一點陰影才看得清楚 */
  color: rgba(255, 255, 255, 0.92);
  text-shadow: 0 1px 3px rgba(10, 60, 110, 0.45);
  margin-bottom: 8px;
}
.places-head span { font-family: var(--serif-en); font-size: 1rem; color: #fff; margin-left: 4px; }
.places {
  --card: 128px;
  position: relative;
  list-style: none;
  display: flex;
  gap: 12px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  /* 頭尾留白，第一張和最後一張也能滑到正中間 */
  padding: 10px calc(50% - var(--card) / 2) 18px;
  scrollbar-width: none;
}
.places::-webkit-scrollbar { display: none; }
.places li { flex: 0 0 var(--card); scroll-snap-align: center; }
.spot {
  width: 100%;
  display: grid;
  grid-template-columns: 1fr;
  padding: 6px 6px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--paper);
  color: var(--ink);
  font: inherit;
  text-align: center;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(61, 86, 132, 0.08);
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), border-color 0.3s, box-shadow 0.3s;
}
.spot > .limg { aspect-ratio: 1; height: auto; border-radius: calc(var(--radius-md) - 6px); background: var(--wash); }
.spot :deep(img.main) { width: 100%; height: 100%; object-fit: cover; display: block; }
.spot .no { font-family: var(--serif-en); font-size: 0.75rem; letter-spacing: 0.15em; color: var(--primary-soft); margin-top: 6px; line-height: 1.2; }
.spot .nm { font-size: 0.95rem; letter-spacing: 0.12em; font-weight: 600; line-height: 1.4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.spot .el { font-family: var(--serif-en); font-size: 0.78rem; color: var(--muted); letter-spacing: 0.05em; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.spot.hot {
  border-color: var(--primary);
  transform: translateY(-6px);
  box-shadow: 0 12px 26px rgba(61, 86, 132, 0.18);
}

/* ── 照片視窗 ── */
.mm {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(61, 86, 132, 0.55);
  backdrop-filter: blur(8px);
}
.mm-card {
  position: relative;
  width: min(88vw, 420px, calc((100dvh - 230px) * 0.75));
  min-width: 260px;
  padding: 14px 14px 12px;
  border-radius: var(--radius-md);
  background: var(--paper);
  box-shadow: 0 30px 80px rgba(25, 38, 66, 0.35);
  text-align: center;
}
.mm-x {
  position: absolute;
  top: -14px;
  right: -14px;
  z-index: 1;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 2px solid #fff;
  background: var(--primary);
  color: #fff;
  font-size: 1.5rem;
  line-height: 1;
  cursor: pointer;
  display: grid;
  place-items: center;
  box-shadow: 0 6px 16px rgba(25, 38, 66, 0.3);
  transition: transform 0.2s;
}
.mm-x:hover { transform: rotate(90deg); }
.chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin-bottom: 10px; }
.chips button {
  font: inherit;
  font-size: 0.78rem;
  letter-spacing: 0.08em;
  padding: 2px 11px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--line);
  background: #fff;
  color: var(--muted);
  cursor: pointer;
}
.chips button.on { background: var(--primary); border-color: var(--primary); color: #fff; }
/* 手機照片多是 3:4，用同比例的框，橫的照片（求婚布條）整張顯示不裁切 */
.frame {
  aspect-ratio: 3 / 4;
  overflow: hidden;
  border-radius: calc(var(--radius-md) - 6px);
  background: var(--cream);
}
.frame :deep(img.main) { width: 100%; height: 100%; object-fit: contain; display: block; }
.thumbs { display: flex; justify-content: center; gap: 6px; margin-top: 10px; }
.thumbs button { width: 42px; height: 42px; padding: 0; border: 2px solid transparent; border-radius: var(--radius-sm); overflow: hidden; cursor: pointer; opacity: 0.6; background: none; }
.thumbs button.on { border-color: var(--primary); opacity: 1; }
.thumbs img { width: 100%; height: 100%; object-fit: cover; display: block; }
.meta { display: flex; align-items: center; justify-content: space-between; margin-top: 10px; }
.meta h4 { font-size: 1.25rem; letter-spacing: 0.2em; font-weight: 600; }
.meta p { font-family: var(--serif-en); color: var(--primary); letter-spacing: 0.1em; }
.arrow {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 1px solid var(--line);
  background: #fff;
  color: var(--primary);
  font-size: 1.4rem;
  line-height: 1;
  cursor: pointer;
  display: grid;
  place-items: center;
}
.idx { font-family: var(--serif-en); letter-spacing: 0.2em; color: var(--muted); font-size: 0.8rem; }

/* ── 平板：地圖放大，卡片也大一點 ── */
@media (min-width: 768px) {
  .scene { --bw: min(84vw, 720px); --rz0: -6deg; margin-bottom: 0; }
  .scene.wide { --bw: 84vw; --rz0: -3deg; }
  .pin { --pin: 30px; }
  .places { --card: 156px; gap: 16px; }
}

/* ── 桌機：地圖置中放大，海圖面板左右留邊（點圖釘看照片，不放清單） ── */
@media (min-width: 1200px) and (hover: hover) and (pointer: fine) {
  .stage { --sea-y: 50%; --sea-r: 28px; width: calc(100% - 64px); margin-top: 24px; padding: 40px 0 56px; }
  .scene { --bw: min(46vw, 68vh, 780px); --rz0: -8deg; margin: calc(var(--bw) * var(--ratio) * -0.12) auto calc(var(--bw) * var(--ratio) * -0.06); }
  .scene.wide { --bw: min(54vw, 960px); --rz0: -4deg; margin: 0 auto; }
  .board { --rx: calc(46deg + var(--tilt-x) * 1deg); }
  .pin { --pin: 30px; }
  .label { font-size: 0.85rem; }
}
@media (prefers-reduced-motion: reduce) {
  .head { animation: none; transition: none; }
}
</style>
