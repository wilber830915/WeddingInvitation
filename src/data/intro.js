// ============================================================
//  開場的兩個時間點（給 main.js 判斷什麼時候開始在背景抓其他照片）
//  - coverDone：封面的緞帶整個飄走、封面移除（App.vue 收到 CoverScreen 的 done）
//  - collageDone：開場照片拼貼的進場動畫播完（IntroCollage.vue）
//  開場時手機最忙，這時候抓照片會跟動畫搶網路和解碼；兩個都完成後再抓
// ============================================================
function deferred() {
  let resolve
  const promise = new Promise((r) => (resolve = r))
  return { promise, resolve }
}

export const coverDone = deferred()
export const collageDone = deferred()

// 中尺寸圖（寬 480px、保持原比例，scripts/convert-photos.mjs 產生）：開場拼貼周圍的小圖用
export const medium = (src) => src.replace('photos/', 'photos/medium/')
