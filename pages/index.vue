<template>
  <NuxtPage />
</template>

<script setup lang="ts">
// Root page — redirects to dashboard if authenticated, login otherwise
import { useAuthStore } from '~/stores/authStore'
import { navigateTo } from '#app'

const authStore = useAuthStore()
await authStore.initialize()

if (authStore.isAuthenticated) {
  await navigateTo('/dashboard')
} else {
  await navigateTo('/login')
}
</script>
