<script setup>
import { reactive, ref } from 'vue'
import config from '../config.js'

const form = reactive({
  name: '',
  phone: '',
  side: '男方親友',
  attending: '會出席',
  guests: 1,
  vegetarian: 0,
  childSeats: 0,
  message: '',
})
const status = ref('idle') // idle | sending | done | error

async function submit() {
  status.value = 'sending'
  const payload = { ...form, submittedAt: new Date().toISOString() }

  // 沒設定 endpoint 就是示範模式
  if (!config.rsvp.endpoint) {
    console.info('[RSVP 示範模式] 尚未設定 endpoint，資料：', payload)
    setTimeout(() => (status.value = 'done'), 600)
    return
  }

  try {
    // 用 text/plain 送出，避免 Google Apps Script 的 CORS 預檢 (preflight) 問題
    const res = await fetch(config.rsvp.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    })
    const data = await res.json()
    status.value = data.ok ? 'done' : 'error'
  } catch (e) {
    console.error(e)
    status.value = 'error'
  }
}
</script>

<template>
  <section>
    <h3 class="section-title" v-reveal>R.S.V.P.</h3>
    <p class="section-sub" v-reveal>出席回覆 · 請於 {{ config.rsvp.deadline }} 前回覆</p>

    <div v-if="status === 'done'" class="card thanks">
      <p class="big">謝謝你的回覆！</p>
      <p v-if="form.attending === '會出席'">期待在婚禮上見到你 🌿</p>
      <p v-else>雖然不能到場，也謝謝你的祝福 💐</p>
    </div>

    <form v-else class="card" v-reveal @submit.prevent="submit">
      <label>
        <span>姓名 *</span>
        <input v-model.trim="form.name" required placeholder="你的名字" />
      </label>
      <label>
        <span>聯絡電話</span>
        <input v-model.trim="form.phone" type="tel" placeholder="09xx-xxx-xxx" />
      </label>

      <fieldset>
        <legend>您是</legend>
        <label v-for="o in ['男方親友', '女方親友']" :key="o" class="pill">
          <input v-model="form.side" type="radio" :value="o" /><span>{{ o }}</span>
        </label>
      </fieldset>

      <fieldset>
        <legend>是否出席 *</legend>
        <label v-for="o in ['會出席', '無法出席']" :key="o" class="pill">
          <input v-model="form.attending" type="radio" :value="o" /><span>{{ o }}</span>
        </label>
      </fieldset>

      <template v-if="form.attending === '會出席'">
        <div class="row">
          <label>
            <span>出席人數</span>
            <input v-model.number="form.guests" type="number" min="1" max="10" />
          </label>
          <label>
            <span>素食人數</span>
            <input v-model.number="form.vegetarian" type="number" min="0" :max="form.guests" />
          </label>
          <label>
            <span>兒童椅</span>
            <input v-model.number="form.childSeats" type="number" min="0" max="5" />
          </label>
        </div>
      </template>

      <label>
        <span>想對我們說的話</span>
        <textarea v-model.trim="form.message" rows="3" placeholder="給新人的祝福～" />
      </label>

      <p v-if="status === 'error'" class="error">送出失敗了，請稍後再試，或直接聯絡新人 🙏</p>
      <button class="btn" type="submit" :disabled="status === 'sending'">
        {{ status === 'sending' ? '送出中…' : '送出回覆' }}
      </button>
    </form>
  </section>
</template>

<style scoped>
.card {
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 20px;
  padding: 28px 22px;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
label { display: flex; flex-direction: column; gap: 6px; font-size: 0.9rem; color: var(--muted); }
input, textarea {
  font: inherit;
  color: var(--ink);
  padding: 10px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  outline: none;
  transition: border-color 0.2s;
}
input:focus, textarea:focus { border-color: var(--sage); }
fieldset { border: none; display: flex; flex-wrap: wrap; gap: 10px; }
legend { font-size: 0.9rem; color: var(--muted); margin-bottom: 6px; width: 100%; }
.pill { flex-direction: row; }
.pill input { position: absolute; opacity: 0; pointer-events: none; }
.pill span {
  padding: 8px 20px; border: 1px solid var(--line); border-radius: 999px;
  color: var(--ink); cursor: pointer; transition: all 0.2s;
}
.pill input:checked + span { background: var(--sage); border-color: var(--sage); color: #fff; }
.pill input:focus-visible + span { outline: 2px solid var(--sage-dark); outline-offset: 2px; }
.row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.row input { width: 100%; }
.btn { align-self: center; margin-top: 4px; }
.error { color: #b5524b; font-size: 0.9rem; text-align: center; }
.thanks { text-align: center; align-items: center; }
.big { font-size: 1.3rem; color: var(--sage-dark); }
</style>
