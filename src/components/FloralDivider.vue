<template>
  <div class="divider" aria-hidden="true">
    <span class="line" />
    <svg viewBox="0 0 60 24" width="60" height="24">
      <ellipse cx="16" cy="12" rx="10" ry="4" fill="#a8bf9f" transform="rotate(-20 16 12)" />
      <ellipse cx="44" cy="12" rx="10" ry="4" fill="#a8bf9f" transform="rotate(20 44 12)" />
      <circle cx="30" cy="12" r="6" fill="#efc3bf" />
      <circle cx="30" cy="12" r="2.5" fill="#f4d58d" />
    </svg>
    <span class="line" />
  </div>
</template>

<style scoped>
.divider { display: flex; align-items: center; justify-content: center; gap: 12px; max-width: 320px; margin: 0 auto; }
.line { flex: 1; height: 1px; background: var(--line); }
</style>
