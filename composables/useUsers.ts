// ============================================================
// useUsers composable — connects pages to UserService
// ============================================================
import { ref, computed } from 'vue'
import { useToast } from 'primevue/usetoast'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { UserService } from '~/application/services/UserService'
import type { User } from '~/domain/entities/User'
import type { CreateUserDto, UpdateUserDto } from '~/application/dto/index'
import { useAuthStore } from '~/stores/authStore'
import { DomainError } from '~/domain/errors/DomainErrors'

export function useUsers() {
  const toast = useToast()
  const authStore = useAuthStore()

  const users = ref<User[]>([])
  const isLoading = ref(false)
  const total = ref(0)
  const page = ref(1)
  const limit = ref(15)

  const actor = computed(() => ({
    id:   authStore.currentUser?.userId,
    name: authStore.currentUser?.username,
  }))

  function getService(): UserService {
    return getServiceSync<UserService>(TOKENS.UserService)
  }

  async function load(filters?: { search?: string; roleId?: string; status?: string }) {
    isLoading.value = true
    try {
      const result = await getService().getPaginated({
        page: page.value,
        limit: limit.value,
        search: filters?.search,
        roleId: filters?.roleId,
        status: filters?.status,
      })
      users.value = result.data
      total.value = result.total
    } catch (err) {
      toastError(err)
    } finally {
      isLoading.value = false
    }
  }

  async function create(dto: CreateUserDto): Promise<User | null> {
    try {
      const user = await getService().create(dto, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: 'User Created', detail: `"${user.username}" has been created.`, life: 3000 })
      return user
    } catch (err) {
      toastError(err)
      return null
    }
  }

  async function update(dto: UpdateUserDto): Promise<User | null> {
    try {
      const user = await getService().update(dto, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: 'User Updated', detail: `"${user.username}" has been updated.`, life: 3000 })
      return user
    } catch (err) {
      toastError(err)
      return null
    }
  }

  async function setStatus(userId: string, status: 'active' | 'inactive'): Promise<boolean> {
    try {
      await getService().setStatus(userId, status, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: `User ${status === 'active' ? 'Activated' : 'Deactivated'}`, life: 3000 })
      return true
    } catch (err) {
      toastError(err)
      return false
    }
  }

  async function resetPassword(userId: string, newPassword: string): Promise<boolean> {
    try {
      await getService().resetPassword(userId, newPassword, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: 'Password Reset', detail: 'Password has been reset.', life: 3000 })
      return true
    } catch (err) {
      toastError(err)
      return false
    }
  }

  function toastError(err: unknown) {
    const msg = err instanceof DomainError ? err.message : 'An unexpected error occurred'
    toast.add({ severity: 'error', summary: 'Error', detail: msg, life: 5000 })
    if (!(err instanceof DomainError)) console.error(err)
  }

  return {
    users, isLoading, total, page, limit,
    load, create, update, setStatus, resetPassword,
  }
}
