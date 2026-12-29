import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { i18n } from './i18n'
import Vue3JsonLD from 'vue3-json-ld'
import { initGA4 } from './services/ga4Tracking'
import { initAdmitadTracking } from './services/admitadTracking'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(Vue3JsonLD) //  Подключаем плагин
app.use(i18n)

// Инициализировать аналитику после первичного рендера, чтобы не блокировать main thread.
if (typeof window !== 'undefined') {
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(() => {
      initGA4()
      initAdmitadTracking()
    }, { timeout: 2000 })
  } else {
    setTimeout(() => {
      initGA4()
      initAdmitadTracking()
    }, 1200)
  }
}

app.mount('#app')
