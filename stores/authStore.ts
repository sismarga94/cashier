// ============================================================
// Auth Store — Pinia
// ============================================================
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { AuthService } from '~/application/services/AuthService'
import type { SessionUser } from '~/domain/interfaces/index'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<SessionUser | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const isAuthenticated = computed(() => user.value !== null)
  const currentUser = computed(() => user.value)
  const userRole = computed(() => user.value?.roleName ?? '')

  async function initialize(): Promise<void> {
    try {
      const auth = getServiceSync<AuthService>(TOKENS.AuthService)
      user.value = await auth.getCurrentUser()
    } catch {
      user.value = null
    }
  }

  async function login(username: string, password: string, rememberMe = false): Promise<void> {
    isLoading.value = true
    error.value = null
    try {
      const auth = getServiceSync<AuthService>(TOKENS.AuthService)
      user.value = await auth.login(username, password, rememberMe)
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Login failed'
      throw err
    } finally {
      isLoading.value = false
    }
  }

  async function logout(): Promise<void> {
    try {
      const auth = getServiceSync<AuthService>(TOKENS.AuthService)
      await auth.invalidate()
    } finally {
      user.value = null
    }
  }

  async function hasPermission(menuCode: string, action: 'view' | 'create' | 'edit' | 'delete' | 'configure'): Promise<boolean> {
    if (!user.value) return false
    try {
      const auth = getServiceSync<AuthService>(TOKENS.AuthService)
      return auth.hasPermission(menuCode, action)
    } catch {
      return false
    }
  }

  return {
    user,
    isLoading,
    error,
    isAuthenticated,
    currentUser,
    userRole,
    initialize,
    login,
    logout,
    hasPermission,
  }
})
