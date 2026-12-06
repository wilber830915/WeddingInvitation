/**
 * RSVP 後端：把喜帖表單回覆寫進 Google 試算表
 * 部署方式見 README.md 的「設定 RSVP」
 */
const HEADERS = ['送出時間', '姓名', '電話', '身分', '是否出席', '人數', '素食', '兒童椅', '留言']

function doPost(e) {
  const lock = LockService.getScriptLock()
  lock.waitLock(10000) // 避免多人同時送出時寫入打架
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0]
    if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS)

    const d = JSON.parse(e.postData.contents)
    const attending = d.attending === '會出席'
    sheet.appendRow([
      new Date(),
      String(d.name || '').slice(0, 50),
      "'" + String(d.phone || '').slice(0, 30), // 前面加 ' 避免 09 開頭被當數字吃掉 0
      d.side,
      d.attending,
      attending ? Number(d.guests) || 0 : 0,
      attending ? Number(d.vegetarian) || 0 : 0,
      attending ? Number(d.childSeats) || 0 : 0,
      String(d.message || '').slice(0, 500),
    ])
    return json({ ok: true })
  } catch (err) {
    return json({ ok: false, error: String(err) })
  } finally {
    lock.releaseLock()
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)
}
