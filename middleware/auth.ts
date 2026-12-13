// ============================================================
// Auth Middleware — protects all non-public routes
// ============================================================
import { defineNuxtRouteMiddleware, navigateTo } from '#app'
import { useAuthStore } from '~/stores/authStore'

export default defineNuxtRouteMiddleware(async (to) => {
  // Public routes — no auth required
  const publicRoutes = ['/login', '/']
  if (publicRoutes.includes(to.path)) return

  const authStore = useAuthStore()

  // Ensure session is loaded
  if (!authStore.isAuthenticated) {
    await authStore.initialize()
  }

  if (!authStore.isAuthenticated) {
    return navigateTo('/login')
  }
})
