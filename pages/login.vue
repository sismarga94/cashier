<template>
  <main class="login-page" aria-label="Login">
    <div class="login-card">
      <!-- Brand -->
      <div class="login-card__brand">
        <i class="pi pi-receipt login-card__icon" aria-hidden="true" />
        <h1 class="login-card__title">Restaurant POS</h1>
        <p class="login-card__subtitle">Sign in to continue</p>
      </div>

      <!-- Form -->
      <form class="login-form" novalidate @submit.prevent="handleLogin">
        <div class="form-field">
          <label for="username" class="form-label">Username</label>
          <InputText
            id="username"
            v-model="form.username"
            type="text"
            class="form-input"
            :class="{ 'p-invalid': errors.username }"
            autocomplete="username"
            placeholder="Enter username"
            :disabled="isLoading"
            autofocus
          />
          <small v-if="errors.username" class="form-error" role="alert">
            {{ errors.username }}
          </small>
        </div>

        <div class="form-field">
          <label for="password" class="form-label">Password</label>
          <Password
            id="password"
            v-model="form.password"
            class="form-input-password"
            :class="{ 'p-invalid': errors.password }"
            :feedback="false"
            toggle-mask
            autocomplete="current-password"
            placeholder="Enter password"
            :disabled="isLoading"
            input-id="password-input"
          />
          <small v-if="errors.password" class="form-error" role="alert">
            {{ errors.password }}
          </small>
        </div>

        <div class="form-field form-field--inline">
          <Checkbox
            v-model="form.rememberMe"
            input-id="remember-me"
            :binary="true"
            :disabled="isLoading"
          />
          <label for="remember-me" class="form-label form-label--inline">
            Remember me
          </label>
        </div>

        <!-- General error -->
        <div v-if="generalError" class="login-error" role="alert" aria-live="assertive">
          <i class="pi pi-exclamation-circle" aria-hidden="true" />
          {{ generalError }}
        </div>

        <Button
          type="submit"
          class="login-btn"
          :loading="isLoading"
          :disabled="isLoading"
          label="Sign In"
          icon="pi pi-sign-in"
          icon-pos="right"
        />
      </form>

      <p class="login-card__version">Restaurant POS v1.0</p>
    </div>
  </main>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import Checkbox from 'primevue/checkbox'
import Button from 'primevue/button'
import { useAuthStore } from '~/stores/authStore'
import { ValidationError } from '~/domain/errors/DomainErrors'

defineOptions({ name: 'LoginPage' })
definePageMeta({ layout: false })

const router = useRouter()
const authStore = useAuthStore()

const form = reactive({ username: '', password: '', rememberMe: false })
const errors = reactive<Record<string, string>>({ username: '', password: '' })
const generalError = ref('')
const isLoading = ref(false)

async function handleLogin() {
  // Reset errors
  errors.username = ''
  errors.password = ''
  generalError.value = ''

  // Basic client-side validation
  if (!form.username.trim()) errors.username = 'Username is required'
  if (!form.password) errors.password = 'Password is required'
  if (errors.username || errors.password) return

  isLoading.value = true
  try {
    await authStore.login(form.username, form.password, form.rememberMe)
    router.push('/dashboard')
  } catch (err) {
    if (err instanceof ValidationError) {
      Object.assign(errors, err.errors)
    } else {
      generalError.value = err instanceof Error ? err.message : 'Login failed. Please try again.'
    }
  } finally {
    isLoading.value = false
  }
}
</script>

<style lang="scss" scoped>
.login-page {
  min-height: 100dvh;
  @include flex-center;
  background: linear-gradient(135deg, #{$sidebar-bg} 0%, #0f1729 100%);
  padding: $space-6;
}

.login-card {
  @include card;
  width: 100%;
  max-width: 420px;
  padding: $space-8;

  &__brand {
    text-align: center;
    margin-bottom: $space-8;
  }

  &__icon {
    font-size: 48px;
    color: $color-primary;
    display: block;
    margin-bottom: $space-4;
  }

  &__title {
    font-size: $text-2xl;
    font-weight: $font-bold;
    color: $color-text;
    margin-bottom: $space-2;
  }

  &__subtitle {
    font-size: $text-base;
    color: $color-text-secondary;
  }

  &__version {
    text-align: center;
    font-size: $text-xs;
    color: $color-text-muted;
    margin-top: $space-6;
  }
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: $space-5;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: $space-2;

  &--inline {
    flex-direction: row;
    align-items: center;
    gap: $space-3;
  }
}

.form-label {
  font-size: $text-sm;
  font-weight: $font-medium;
  color: $color-text;

  &--inline {
    margin: 0;
    cursor: pointer;
    user-select: none;
  }
}

.form-input {
  width: 100%;
}

.form-input-password {
  width: 100%;

  :deep(.p-password-input) {
    width: 100%;
  }
}

.form-error {
  color: $color-danger;
  font-size: $text-xs;
}

.login-error {
  @include flex-start;
  gap: $space-2;
  background: rgb(239 68 68 / 10%);
  border: 1px solid rgb(239 68 68 / 30%);
  border-radius: $radius-md;
  padding: $space-3 $space-4;
  color: $color-danger;
  font-size: $text-sm;
}

.login-btn {
  width: 100%;
  min-height: 44px;
  margin-top: $space-2;
  font-size: $text-base;
  font-weight: $font-semibold;
}
</style>
