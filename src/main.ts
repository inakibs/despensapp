import { createApp } from 'vue'
import App from '@/app/App.vue'
import { router } from '@/app/router'
import '@/styles/main.css'
import { registerPwa } from '@/core/pwa/pwa'

createApp(App).use(router).mount('#app')
registerPwa()
