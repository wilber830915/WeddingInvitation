// ============================================================
//  照片預先載入：在背景先抓照片，抽籤、打開地圖時照片已經在瀏覽器快取裡，不用等。
//  - 什麼時候開始抓由 main.js 決定（開場播完、瀏覽器閒下來才開始）
//  - 一次只抓幾張，不跟頁面本身搶網路
//  - priority() 可以把某幾張插到最前面（例如下一支籤）
//  - 開了「省流量」模式就只抓籤和地圖要用的，不抓全部大圖
// ============================================================
const MAX = 3 // 同時下載幾張
const queue = []
const seen = new Set()
const keep = [] // 留著 Image 物件，瀏覽器比較不會把解碼好的圖丟掉
let running = 0

function pump() {
  while (running < MAX && queue.length) {
    const src = queue.shift()
    running++
    const img = new Image()
    img.decoding = 'async'
    img.onload = img.onerror = () => {
      running--
      pump()
    }
    img.src = src
    keep.push(img)
  }
}

function add(urls, first) {
  const list = urls.filter((u) => u && !seen.has(u))
  list.forEach((u) => seen.add(u))
  if (first) queue.unshift(...list)
  else queue.push(...list)
  pump()
}

// 排到最後面
export const preload = (urls) => add(urls, false)

// 插到最前面（已經在排隊的也拉到前面）
export function priority(urls) {
  const list = urls.filter(Boolean)
  for (const u of list) {
    const i = queue.indexOf(u)
    if (i >= 0) queue.splice(i, 1)
    seen.delete(u)
  }
  add(list.filter((u) => !keep.some((img) => img.src.endsWith(u))), true)
}

export const saveData = typeof navigator !== 'undefined' && navigator.connection?.saveData === true
