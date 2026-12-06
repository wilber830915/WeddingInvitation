<!-- 手繪感花草枝條 SVG，用 CSS transform 翻轉/旋轉放在不同角落 -->
<template>
  <svg viewBox="0 0 200 200" class="branch" aria-hidden="true">
    <path d="M10 190 C 60 150, 90 110, 120 60 S 170 15, 190 10" fill="none" stroke="#7d9677" stroke-width="2" stroke-linecap="round" />
    <path d="M70 140 C 60 120, 40 115, 30 120" fill="none" stroke="#7d9677" stroke-width="1.5" />
    <path d="M105 90 C 120 85, 135 92, 140 100" fill="none" stroke="#7d9677" stroke-width="1.5" />
    <g fill="#a8bf9f">
      <ellipse cx="40" cy="168" rx="14" ry="6" transform="rotate(-35 40 168)" />
      <ellipse cx="62" cy="160" rx="13" ry="5.5" transform="rotate(40 62 160)" />
      <ellipse cx="38" cy="118" rx="12" ry="5" transform="rotate(15 38 118)" />
      <ellipse cx="92" cy="118" rx="14" ry="6" transform="rotate(-50 92 118)" />
      <ellipse cx="135" cy="98" rx="12" ry="5" transform="rotate(30 135 98)" />
      <ellipse cx="128" cy="45" rx="13" ry="5.5" transform="rotate(-20 128 45)" />
      <ellipse cx="160" cy="34" rx="12" ry="5" transform="rotate(45 160 34)" />
    </g>
    <g fill="#c9d8c1">
      <ellipse cx="80" cy="132" rx="11" ry="4.5" transform="rotate(60 80 132)" />
      <ellipse cx="112" cy="74" rx="11" ry="4.5" transform="rotate(-60 112 74)" />
      <ellipse cx="178" cy="22" rx="10" ry="4" transform="rotate(-25 178 22)" />
    </g>
    <g v-for="(f, i) in flowers" :key="i" :transform="`translate(${f.x} ${f.y}) scale(${f.s})`">
      <circle v-for="a in 5" :key="a" :cx="Math.cos((a * 72 * Math.PI) / 180) * 6" :cy="Math.sin((a * 72 * Math.PI) / 180) * 6" r="5.5" :fill="f.c" />
      <circle r="3" fill="#f4d58d" />
    </g>
  </svg>
</template>

<script setup>
const flowers = [
  { x: 120, y: 60, s: 1.3, c: '#efc3bf' },
  { x: 30, y: 120, s: 0.9, c: '#f6dcd9' },
  { x: 142, y: 102, s: 0.8, c: '#e8b4b0' },
  { x: 190, y: 10, s: 1, c: '#efc3bf' },
]
</script>

<style scoped>
.branch { width: 100%; height: 100%; display: block; }
</style>
