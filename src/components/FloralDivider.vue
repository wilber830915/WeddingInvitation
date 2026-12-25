<!-- 段落分隔線：中間是一個線條小蝴蝶結（呼應封面的藍色緞帶），兩邊細線從外往內慢慢浮現，靠近蝴蝶結有一顆小圓點 -->
<template>
  <div class="divider" aria-hidden="true">
    <span class="line left" />
    <svg class="bow" viewBox="0 0 48 24" width="48" height="24">
      <!-- 兩個環 -->
      <path class="loop" d="M24 11 C 18 3.5, 7.5 3, 8.5 9.8 C 9.4 15, 18 14.2, 24 11 Z" />
      <path class="loop" d="M24 11 C 30 3.5, 40.5 3, 39.5 9.8 C 38.6 15, 30 14.2, 24 11 Z" />
      <!-- 兩條尾巴，尾端剪成斜的 -->
      <path class="tail" d="M23 12.4 C 21.4 15.6, 19 18.6, 15.6 21.2 L 17.6 21.8" />
      <path class="tail" d="M25 12.4 C 26.6 15.6, 29 18.6, 32.4 21.2 L 30.4 21.8" />
      <!-- 結 -->
      <ellipse class="knot" cx="24" cy="11.2" rx="2.4" ry="2.8" />
    </svg>
    <span class="line right" />
  </div>
</template>

<style scoped>
.divider {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  max-width: 340px;
  margin: 0 auto;
}
.line {
  position: relative;
  flex: 1;
  height: 1px;
  background: linear-gradient(to right, transparent, var(--primary-soft));
  opacity: 0.7;
}
.line.right { background: linear-gradient(to left, transparent, var(--primary-soft)); }
/* 線靠近蝴蝶結那頭的小圓點 */
.line::after {
  content: '';
  position: absolute;
  top: 50%;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--primary-soft);
  transform: translateY(-50%);
}
.line.left::after { right: 0; }
.line.right::after { left: 0; }

.bow { flex: none; overflow: visible; }
.loop {
  fill: var(--primary-light);
  fill-opacity: 0.55;
  stroke: var(--primary-soft);
  stroke-width: 1.1;
  stroke-linejoin: round;
}
.tail {
  fill: none;
  stroke: var(--primary-soft);
  stroke-width: 1.1;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.knot { fill: var(--primary-soft); }
</style>
