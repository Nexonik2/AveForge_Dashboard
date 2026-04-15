import Alpine from 'alpinejs'
import collapse from '@alpinejs/collapse' // 1. Import it
import { dashboardStore } from './store.js'

// 2. Register it BEFORE Alpine starts
Alpine.plugin(collapse)

window.Alpine = Alpine
Alpine.data('dashboardApp', dashboardStore)
Alpine.start()