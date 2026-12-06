import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// base: './' 讓 build 出來的檔案用相對路徑，可直接丟到 GitHub Pages / Netlify 任何子路徑
export default defineConfig({
  plugins: [vue()],
  base: './',
})
