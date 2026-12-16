import { createPinia } from 'pinia'
import { AccessibilitySystem } from 'pixi.js'
import { createApp } from 'vue'
import App from './app.vue'
import 'virtual:uno.css'

AccessibilitySystem.defaultOptions.activateOnTab = false

const app = createApp(App)
app.use(createPinia())
app.mount('#app')
