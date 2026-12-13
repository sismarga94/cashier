// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  // SPA mode — required for Capacitor WebView (no SSR)
  ssr: false,

  app: {
    head: {
      title: 'Restaurant POS',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'theme-color', content: '#1a1f36' },
      ],
    },
    baseURL: '/',
  },

  modules: ['@nuxt/eslint'],

  // Auto-imports
  imports: {
    dirs: [
      'composables/**',
      'stores/**',
      'utils/**',
    ],
  },

  components: [
    { path: '~/components', pathPrefix: false },
  ],

  // CSS / SCSS
  css: [
    'primeicons/primeicons.css',
    '~/assets/scss/main.scss',
  ],

  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          // Inject variables + mixins into every SFC <style> block.
          // _mixins.scss already @use's variables internally, so Sass
          // deduplicates — no duplicate-variable error.
          additionalData: '@use "~/assets/scss/variables" as *;\n@use "~/assets/scss/mixins" as *;\n',
        },
      },
    },
    build: {
      target: 'esnext',
    },
    optimizeDeps: {
      include: ['idb', 'uuid', 'primevue', '@primevue/themes/aura', 'bcrypt-ts'],
    },
  },

  typescript: {
    strict: true,
    typeCheck: false, // enable after node_modules installed
  },

  devtools: { enabled: true },

  compatibilityDate: '2024-11-01',
})
