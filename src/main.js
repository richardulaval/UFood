import './assets/bulma.scss'
import './assets/main.css'
import '@fortawesome/fontawesome-free/css/all.css'

import { createApp } from 'vue'
import { router } from './router'
import App from './App.vue'

const app = createApp(App)

app.use(router)

app.mount('#app')
