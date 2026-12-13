// ============================================================
// useStores composable
// ============================================================
import { ref, computed } from 'vue'
import { useToast } from 'primevue/usetoast'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { StoreService } from '~/application/services/StoreService'
import type { Store } from '~/domain/entities/Inventory'
import type { CreateStoreDto, UpdateStoreDto } from '~/application/dto/index'
import { useAuthStore } from '~/stores/authStore'
import { DomainError } from '~/domain/errors/DomainErrors'

export function useStores() {
  const toast     = useToast()
  const authStore = useAuthStore()

  const stores     = ref<Store[]>([])
  const isLoading  = ref(false)
  const total      = ref(0)
  const page       = ref(1)
  const limit      = ref(15)

  const actor = computed(() => ({
    id:   authStore.currentUser?.userId,
    name: authStore.currentUser?.username,
  }))

  function svc(): StoreService {
    return getServiceSync<StoreService>(TOKENS.StoreService)
  }

  async function load(filters?: { search?: string; status?: string }) {
    isLoading.value = true
    try {
      const result = await svc().getPaginated({
        page: page.value,
        limit: limit.value,
        search: filters?.search,
        status: filters?.status,
      })
      stores.value = result.data
      total.value  = result.total
    } catch (err) {
      toastError(err)
    } finally {
      isLoading.value = false
    }
  }

  async function getAll(activeOnly = false): Promise<Store[]> {
    try {
      return await svc().getAll(activeOnly)
    } catch (err) {
      toastError(err)
      return []
    }
  }

  async function create(dto: CreateStoreDto): Promise<Store | null> {
    try {
      const store = await svc().create(dto, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: 'Store Created', detail: `"${store.name}" has been created.`, life: 3000 })
      return store
    } catch (err) {
      toastError(err)
      return null
    }
  }

  async function update(dto: UpdateStoreDto): Promise<Store | null> {
    try {
      const store = await svc().update(dto, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: 'Store Updated', detail: `"${store.name}" has been updated.`, life: 3000 })
      return store
    } catch (err) {
      toastError(err)
      return null
    }
  }

  async function setStatus(storeId: string, status: 'active' | 'inactive'): Promise<boolean> {
    try {
      await svc().setStatus(storeId, status, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: `Store ${status === 'active' ? 'Activated' : 'Deactivated'}`, life: 3000 })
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
    stores, isLoading, total, page, limit,
    load, getAll, create, update, setStatus,
  }
}
