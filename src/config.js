// ============================================================
//  喜帖所有內容都在這裡改，不用動元件程式碼
// ============================================================
// 照片小工具：photo('IMG_0295') → { src: 'photos/IMG_0295.webp', caption: '' }
// 第二個參數可以加說明文字或顯示方式，例如 photo('IMG_0314', { caption: '求婚那天' })
const photo = (name, extra = {}) => ({ src: 'photos/' + name + '.webp', caption: '', ...extra })

export default {
  groom: { name: '温偉成', en: 'Wei-Cheng' },
  bride: { name: '陳美玲', en: 'Mei-Ling' },

  // 雙方家長（顯示在邀請文字下方）
  parents: {
    groom: ['温謝秋梅', '温仁宏', '鄒彩美'],
    bride: ['陳水生', '蔡寶珠'],
  },

  // 婚禮開始時間（台灣時間，ISO 格式）
  date: '2027-01-02T12:00:00+08:00',

  invitationText: [
    '在最好的季節，遇見最對的人',
    '誠摯邀請您見證我們的幸福時刻',
    '與我們分享這份喜悅',
  ],

  // 流程時間
  schedule: [
    { time: '11:30', title: '迎賓入席' },
    { time: '12:00', title: '家宴開始' },
  ],

  venue: {
    name: '家欣樓',
    address: '新竹市北區民富里經國路二段399號',
    note: '', // 停車或交通提醒，留空就不顯示
  },

  // 照片：原始照片放在 Image/，執行 npm run photos 會轉成 public/photos/原檔名.webp
  // 這裡寫檔名（不含副檔名）就好。相簿照這個順序播放：兩人合照開頭 → 一路爬過的山 → 最後是求婚
  // 想加說明文字或特殊顯示，就把那張改寫成 photo('檔名', { ... })：
  //   caption: '說明文字'   fit: 'contain'（橫的或不能裁切的照片，整張顯示不裁切）
  photos: [
    'IMG_3317', 'IMG_0762', 'IMG_0814', 'IMG_0825_Original',
    'IMG_0923', 'IMG_0971', 'IMG_1048', 'IMG_1095',
    'IMG_1129', 'IMG_1148_Original', 'IMG_1392', 'IMG_1873',
    'IMG_1913', 'IMG_1985', 'IMG_1992', 'IMG_2529',
    'IMG_2565', 'IMG_2737', 'IMG_2885', 'IMG_2928',
    'IMG_3024', 'IMG_3107', 'IMG_3283', 'IMG_4068',
    'IMG_4242', 'IMG_4268', 'IMG_4380_Original', 'IMG_4785',
    'IMG_5214', 'IMG_5378', 'IMG_5432', 'IMG_5543',
    'IMG_5629', 'IMG_5714', 'IMG_5800', 'IMG_5856_Original',
    'IMG_5897', 'IMG_6538', 'IMG_6768', 'IMG_7050',
    'IMG_7082', 'IMG_7179', 'IMG_7316', 'IMG_7342',
    'IMG_7411', 'IMG_7473', 'IMG_7690', 'IMG_7715',
    'IMG_7888', 'IMG_8110', 'IMG_8367', 'IMG_8563',
    'IMG_8925', 'IMG_9056', 'IMG_9127', 'IMG_9222',
    'IMG_9265', 'IMG_9515', 'P5180048', 'IMG_0295',
    'IMG_0314',
    photo('IMG_9920', { fit: 'contain' }), // 求婚牌子，整張顯示
  ].map((p) => (typeof p === 'string' ? photo(p) : p)),

  // 開場拼貼：第 1 張放中間當主圖，其餘散在周圍（電腦版 9 張、手機版 7 張）
  introPhotos: ['IMG_3317', 'IMG_0923', 'IMG_2737', 'IMG_6768', 'IMG_8563',
    'IMG_3107', 'IMG_4380_Original', 'P5180048', 'IMG_1129', 'IMG_8110'].map((n) => photo(n)),

  // 桌機版邀請文字旁邊的大照片（手機、平板不顯示）
  heroPhoto: photo('IMG_0923'),

  // 背景音樂放在 public/music/，檔案不存在時音樂按鈕會自動隱藏
  music: 'music/bgm.mp3',

  rsvp: {
    deadline: '2026-12-20',
    // 部署 apps-script/Code.gs 後，把網址貼在這裡（見 README）
    // 留空 = 示範模式，送出不會真的存
    endpoint: '',
  },
}
