// ============================================================
// useProducts composable
// ============================================================
import { ref, computed } from 'vue'
import { useToast } from 'primevue/usetoast'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { ProductService } from '~/application/services/ProductService'
import type { CategoryService } from '~/application/services/CategoryService'
import type { Product, ProductCategory } from '~/domain/entities/Inventory'
import type { CreateProductDto, UpdateProductDto } from '~/application/dto/index'
import { useAuthStore } from '~/stores/authStore'
import { DomainError } from '~/domain/errors/DomainErrors'

export function useProducts() {
  const toast     = useToast()
  const authStore = useAuthStore()

  const products   = ref<Product[]>([])
  const categories = ref<ProductCategory[]>([])
  const isLoading  = ref(false)
  const total      = ref(0)
  const page       = ref(1)
  const limit      = ref(15)

  const actor = computed(() => ({
    id:   authStore.currentUser?.userId,
    name: authStore.currentUser?.username,
  }))

  function prodSvc(): ProductService {
    return getServiceSync<ProductService>(TOKENS.ProductService)
  }

  function catSvc(): CategoryService {
    return getServiceSync<CategoryService>(TOKENS.CategoryService)
  }

  async function load(filters?: { search?: string; categoryId?: string; isActive?: boolean }) {
    isLoading.value = true
    try {
      const result = await prodSvc().getPaginated({
        page:       page.value,
        limit:      limit.value,
        search:     filters?.search,
        categoryId: filters?.categoryId,
        isActive:   filters?.isActive,
      })
      products.value = result.data
      total.value    = result.total
    } catch (err) {
      toastError(err)
    } finally {
      isLoading.value = false
    }
  }

  async function loadCategories(activeOnly = true) {
    try {
      categories.value = await catSvc().getAll(activeOnly)
    } catch (err) {
      toastError(err)
    }
  }

  async function getAll(activeOnly = false): Promise<Product[]> {
    try {
      return await prodSvc().getAll(activeOnly)
    } catch (err) {
      toastError(err)
      return []
    }
  }

  async function getLowStock(): Promise<Product[]> {
    try {
      return await prodSvc().getLowStock()
    } catch (err) {
      toastError(err)
      return []
    }
  }

  async function create(dto: CreateProductDto): Promise<Product | null> {
    try {
      const product = await prodSvc().create(dto, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: 'Product Created', detail: `"${product.name}" has been created.`, life: 3000 })
      return product
    } catch (err) {
      toastError(err)
      return null
    }
  }

  async function update(dto: UpdateProductDto): Promise<Product | null> {
    try {
      const product = await prodSvc().update(dto, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: 'Product Updated', detail: `"${product.name}" has been updated.`, life: 3000 })
      return product
    } catch (err) {
      toastError(err)
      return null
    }
  }

  async function setActive(productId: string, isActive: boolean): Promise<boolean> {
    try {
      await prodSvc().setActive(productId, isActive, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: isActive ? 'Product Activated' : 'Product Deactivated', life: 3000 })
      return true
    } catch (err) {
      toastError(err)
      return false
    }
  }

  async function softDelete(productId: string): Promise<boolean> {
    try {
      await prodSvc().softDelete(productId, actor.value.id, actor.value.name)
      toast.add({ severity: 'success', summary: 'Product Deleted', life: 3000 })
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
    products, categories, isLoading, total, page, limit,
    load, loadCategories, getAll, getLowStock,
    create, update, setActive, softDelete,
  }
}
