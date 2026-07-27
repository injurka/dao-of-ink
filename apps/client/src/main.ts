import Tres from '@tresjs/core'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './app.vue'

import 'virtual:uno.css'

const app = createApp(App)
app.use(createPinia())
app.use(Tres)
app.mount('#app')
