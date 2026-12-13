// ============================================================
// useInventory composable — categories + stock movements
// ============================================================
import { ref, computed } from 'vue'
import { useToast } from 'primevue/usetoast'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { CategoryService } from '~/application/services/CategoryService'
import type { StockService } from '~/application/services/StockService'
import type { ProductCategory, StockMovement } from '~/domain/entities/Inventory'
import type { CreateCategoryDto, UpdateCategoryDto, StockMovementDto } from '~/application/dto/index'
import { useAuthStore } from '~/stores/authStore'
import { DomainError } from '~/domain/errors/DomainErrors'

export function useInventory() {
  const toast     = useToast()
  const authStore = useAuthStore()

  const categories = ref<ProductCategory[]>([])
  const movements  = ref<StockMovement[]>([])
  const isLoading  = ref(false)
  const total      = ref(0)
  const page       = ref(1)
  const limit      = ref(20)

  const actor = computed(() => ({
    id:   authStore.currentUser?.userId ?? '',
    name: authStore.currentUser?.username,
  }))

  function catSvc(): CategoryService {
    return getServiceSync<CategoryService>(TOKENS.CategoryService)
  }

  function stockSvc(): StockService {
    return getServiceSync<StockService>(TOKENS.StockService)
  }

  // ── Category operations ───────────────────────────────────

  async function loadCategories(filters?: { search?: string; isActive?: boolean }) {
    isLoading.value = true
    try {
      const result = await catSvc().getPaginated({
        page:     page.value,
        limit:    limit.value,
        search:   filters?.search,
        isActive: filters?.isActive,
      })
      categories.value = result.data
      total.value      = result.total
    } catch (err) {
      toastError(err)
    } finally {
      isLoading.value = false
    }
  }

  async function getAllCategories(activeOnly = false): Promise<ProductCategory[]> {
    try {
      return await catSvc().getAll(activeOnly)
    } catch (err) {
      toastError(err)
      return []
    }
  }

  async function createCategory(dto: CreateCategoryDto): Promise<ProductCategory | null> {
    try {
      const cat = await catSvc().create(dto, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: 'Category Created', detail: `"${cat.name}" has been created.`, life: 3000 })
      return cat
    } catch (err) {
      toastError(err)
      return null
    }
  }

  async function updateCategory(dto: UpdateCategoryDto): Promise<ProductCategory | null> {
    try {
      const cat = await catSvc().update(dto, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: 'Category Updated', detail: `"${cat.name}" has been updated.`, life: 3000 })
      return cat
    } catch (err) {
      toastError(err)
      return null
    }
  }

  async function setCategoryActive(id: string, isActive: boolean): Promise<boolean> {
    try {
      await catSvc().setActive(id, isActive, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: isActive ? 'Category Activated' : 'Category Deactivated', life: 3000 })
      return true
    } catch (err) {
      toastError(err)
      return false
    }
  }

  async function deleteCategory(id: string): Promise<boolean> {
    try {
      await catSvc().delete(id, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: 'Category Deleted', life: 3000 })
      return true
    } catch (err) {
      toastError(err)
      return false
    }
  }

  // ── Stock movement operations ─────────────────────────────

  async function loadMovements(filters?: {
    storeId?: string
    productId?: string
    movementType?: string
    dateFrom?: string
    dateTo?: string
    search?: string
  }) {
    isLoading.value = true
    try {
      const result = await stockSvc().getMovementsPaginated({
        page:         page.value,
        limit:        limit.value,
        storeId:      filters?.storeId,
        productId:    filters?.productId,
        movementType: filters?.movementType,
        dateFrom:     filters?.dateFrom,
        dateTo:       filters?.dateTo,
        search:       filters?.search,
      })
      movements.value = result.data
      total.value     = result.total
    } catch (err) {
      toastError(err)
    } finally {
      isLoading.value = false
    }
  }

  async function recordMovement(dto: StockMovementDto): Promise<StockMovement | null> {
    try {
      const movement = await stockSvc().recordMovement(dto, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: 'Stock Updated', detail: `Stock movement recorded successfully.`, life: 3000 })
      return movement
    } catch (err) {
      toastError(err)
      return null
    }
  }

  async function getProductMovements(productId: string): Promise<StockMovement[]> {
    try {
      return await stockSvc().getMovementsByProduct(productId)
    } catch (err) {
      toastError(err)
      return []
    }
  }

  function toastError(err: unknown) {
    const msg = err instanceof DomainError ? err.message : 'An unexpected error occurred'
    toast.add({ severity: 'error', summary: 'Error', detail: msg, life: 5000 })
    if (!(err instanceof DomainError)) console.error(err)
  }

  return {
    categories, movements, isLoading, total, page, limit,
    loadCategories, getAllCategories,
    createCategory, updateCategory, setCategoryActive, deleteCategory,
    loadMovements, recordMovement, getProductMovements,
  }
}
