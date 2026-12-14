// ============================================================
//  我們去過的地點：整理 mountains.json + maps.json，籤筒和地圖共用
//  - 只留下有照片、有座標、而且有地圖的地點
//  - story：籤詩上的說明，還沒填的先顯示「等待說明填入」
//  - title：籤上的「你抽到的故事是 …」，沒填就依地點類型自動產生
// ============================================================
import data from './mountains.json'
import maps from './maps.json'

export const STEP = 9 // 立體地圖每一層等高線抬高幾 px

// 依標高找出站在第幾層上（沒填標高的地點站在地面那層）
function heightZ(elev, levels) {
  let i = 0
  while (i + 1 < levels.length && elev >= levels[i + 1]) i++
  return (i + 1) * STEP
}

const byName = {}
for (const [file, name] of Object.entries(data.photos)) {
  const m = name && data.mountains[name]
  const region = m && (m.region || 'taiwan')
  if (!m || !maps[region]) continue
  const { bounds: b, levels } = maps[region]
  byName[name] ??= {
    name,
    ...m,
    region,
    regionName: maps[region].name,
    photos: [],
    x: ((m.lon - b.west) / (b.east - b.west)) * 100, // 在地圖上的位置（%）
    y: ((b.north - m.lat) / (b.north - b.south)) * 100,
    z: heightZ(m.elevation || 0, levels), // 站在第幾層等高線上
  }
  byName[name].photos.push(`photos/${file}.webp`)
}

export const places = Object.values(byName)
export const baiyueCount = places.filter((p) => p.baiyue).length

export const STORY_PLACEHOLDER = '等待說明填入，coming soon'

// 籤上的標題：爬山 → 「爬到雪山主峰山頂的我們」；有說明的特別地點（求婚）→「在富士山求婚的我們」；其他 →「一起去大阪城的我們」
export function storyTitle(p) {
  if (p.title) return p.title
  if (p.icon === 'heart' && p.note) return `在${p.name}${p.note}的我們`
  if (p.icon === 'place') return `一起去${p.name}的我們`
  return `爬到${p.name}山頂的我們`
}

// 小縮圖（npm run photos 會產生）
export const thumb = (src) => src.replace('photos/', 'photos/thumbs/')

// ── 抽籤：載入頁面時洗一次牌，依序往下抽 ──
// 第一支在載入時就決定（沒按「再抽一支」就一直是同一支），重新整理會重新洗牌；
// 重抽不會抽到抽過的，全部抽完才重新洗牌（也不會連續抽到同一支）
const LEVELS = ['吉', '大吉', '大大吉', '超級吉', '終極吉', '宇宙吉']
const random = (n) => Math.floor(Math.random() * n)

function shuffle(n) {
  const a = [...Array(n).keys()]
  for (let i = n - 1; i > 0; i--) {
    const j = random(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

let deck = shuffle(places.length)
let pos = 0
let last = -1

function makeFortune() {
  if (pos >= deck.length) {
    deck = shuffle(places.length)
    if (deck[0] === last && deck.length > 1) deck.push(deck.shift()) // 新的一輪不要一開始就跟上一支一樣
    pos = 0
  }
  const idx = deck[pos++]
  last = idx
  return { place: places[idx], no: idx + 1, level: LEVELS[random(LEVELS.length)] }
}

// 這次頁面的第一支籤
export const fortune = makeFortune()

// 先排好下一支（照片可以先載），按「再抽一支」就拿這支，再排下一支
let upcoming = makeFortune()
export const upcomingFortune = () => upcoming
export function nextFortune() {
  const f = upcoming
  upcoming = makeFortune()
  return f
}

// 1 ~ 99 轉成國字（第十四籤）
export function zhNumber(n) {
  const d = '零一二三四五六七八九'
  if (n < 10) return d[n]
  const t = Math.floor(n / 10)
  const u = n % 10
  return (t > 1 ? d[t] : '') + '十' + (u ? d[u] : '')
}
