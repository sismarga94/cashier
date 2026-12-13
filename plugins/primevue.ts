// ============================================================
// PrimeVue Plugin
// ============================================================
import { defineNuxtPlugin } from '#app'
import PrimeVue from 'primevue/config'
import ToastService from 'primevue/toastservice'
import ConfirmationService from 'primevue/confirmationservice'
import Tooltip from 'primevue/tooltip'

export default defineNuxtPlugin(async (nuxtApp) => {
  // Dynamic import ensures Vite can tree-shake the theme in browser bundle
  const { default: Aura } = await import('@primevue/themes/aura')

  nuxtApp.vueApp.use(PrimeVue, {
    theme: {
      preset: Aura,
      options: {
        prefix: 'p',
        darkModeSelector: '[data-theme="dark"]',
        cssLayer: false,
      },
    },
    ripple: true,
  })

  nuxtApp.vueApp.use(ToastService)
  nuxtApp.vueApp.use(ConfirmationService)
  nuxtApp.vueApp.directive('tooltip', Tooltip)
})
