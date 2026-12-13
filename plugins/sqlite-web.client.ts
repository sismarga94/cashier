// ============================================================
// SQLite Web Initializer Plugin (client-only)
// @capacitor-community/sqlite requires jeep-sqlite web component
// to be defined in the DOM before any database operations on web.
// On Android this plugin is a no-op — Capacitor handles it natively.
// ============================================================
import { defineNuxtPlugin } from '#app'
import { platformDetector } from '~/infrastructure/platform/PlatformDetector'

export default defineNuxtPlugin(async () => {
  if (platformDetector.isAndroid()) return

  // Browser: register jeep-sqlite custom element and wait for it
  try {
    const { defineCustomElements } = await import('jeep-sqlite/loader')
    await defineCustomElements(window)

    // Inject the custom element into the DOM
    const jeepEl = document.querySelector('jeep-sqlite')
    if (!jeepEl) {
      const el = document.createElement('jeep-sqlite') as HTMLElement & { autoSave?: boolean }
      el.autoSave = false
      document.body.appendChild(el)
      // Wait for the element to be ready
      await customElements.whenDefined('jeep-sqlite')
    }
  } catch (err) {
    // jeep-sqlite not critical on web during development without SQLite
    console.warn('[sqlite-web] jeep-sqlite not available, IndexedDB fallback will be used:', err)
  }
})
