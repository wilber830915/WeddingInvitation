// ============================================================
//  三種版面的斷點（JS 與 CSS 共用同一組條件）
//  手機  mobile ：寬度 < 768px
//  平板  tablet ：寬度 ≥ 768px，但不是「大螢幕 + 滑鼠」（iPad 直式、橫式、iPad Pro 都算）
//  桌機  desktop：寬度 ≥ 1200px 且有滑鼠
//  CSS 裡對應寫法：
//    @media (min-width: 768px) { 平板與桌機 }
//    @media (min-width: 1200px) and (hover: hover) and (pointer: fine) { 只有桌機 }
// ============================================================
import { ref } from 'vue'

export const MQ_TABLET = '(min-width: 768px)'
export const MQ_DESKTOP = '(min-width: 1200px) and (hover: hover) and (pointer: fine)'

const tablet = window.matchMedia(MQ_TABLET)
const desktop = window.matchMedia(MQ_DESKTOP)
const current = () => (desktop.matches ? 'desktop' : tablet.matches ? 'tablet' : 'mobile')

// 全站共用一份，視窗大小或平板轉向時自動更新
export const device = ref(current())
const sync = () => (device.value = current())
tablet.addEventListener('change', sync)
desktop.addEventListener('change', sync)

export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
