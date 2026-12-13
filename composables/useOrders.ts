// ============================================================
// useOrders composable
// ============================================================
import { ref, computed } from 'vue'
import { useToast } from 'primevue/usetoast'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { OrderService } from '~/application/services/OrderService'
import type { Order, OrderItem } from '~/domain/entities/Order'
import type { CreateOrderDto, AddOrderItemDto, UpdateOrderItemDto, CancelOrderDto } from '~/application/dto/index'
import { useAuthStore } from '~/stores/authStore'
import { DomainError } from '~/domain/errors/DomainErrors'

export function useOrders() {
  const toast     = useToast()
  const authStore = useAuthStore()

  const orders    = ref<Order[]>([])
  const isLoading = ref(false)
  const total     = ref(0)
  const page      = ref(1)
  const limit     = ref(15)

  const actor = computed(() => ({
    id:   authStore.currentUser?.userId,
    name: authStore.currentUser?.username,
  }))

  function svc(): OrderService {
    return getServiceSync<OrderService>(TOKENS.OrderService)
  }

  async function load(filters?: {
    storeId?: string
    orderStatus?: string
    paymentStatus?: string
    dateFrom?: string
    dateTo?: string
    search?: string
  }) {
    isLoading.value = true
    try {
      const result = await svc().getPaginated({
        page:          page.value,
        limit:         limit.value,
        storeId:       filters?.storeId,
        orderStatus:   filters?.orderStatus,
        paymentStatus: filters?.paymentStatus,
        dateFrom:      filters?.dateFrom,
        dateTo:        filters?.dateTo,
        search:        filters?.search,
      })
      orders.value = result.data
      total.value  = result.total
    } catch (err) {
      toastError(err)
    } finally {
      isLoading.value = false
    }
  }

  async function createOrder(dto: CreateOrderDto): Promise<Order | null> {
    try {
      return await svc().createOrder(dto)
    } catch (err) {
      toastError(err)
      return null
    }
  }

  async function addItem(dto: AddOrderItemDto): Promise<{ order: Order; item: OrderItem } | null> {
    try {
      return await svc().addItem(dto)
    } catch (err) {
      toastError(err)
      return null
    }
  }

  async function updateItem(dto: UpdateOrderItemDto): Promise<Order | null> {
    try {
      return await svc().updateItem(dto, actor.value.id)
    } catch (err) {
      toastError(err)
      return null
    }
  }

  async function removeItem(itemId: string): Promise<Order | null> {
    try {
      return await svc().removeItem(itemId, actor.value.id)
    } catch (err) {
      toastError(err)
      return null
    }
  }

  async function getItems(orderId: string): Promise<OrderItem[]> {
    try {
      return await svc().getItems(orderId)
    } catch (err) {
      toastError(err)
      return []
    }
  }

  async function cancelOrder(dto: CancelOrderDto): Promise<Order | null> {
    try {
      const order = await svc().cancelOrder(dto)
      toast.add({ severity: 'warn', summary: 'Order Cancelled', detail: `Order ${order.orderNumber} cancelled.`, life: 3000 })
      return order
    } catch (err) {
      toastError(err)
      return null
    }
  }

  function toastError(err: unknown) {
    const msg = err instanceof DomainError ? err.message : 'An unexpected error occurred'
    toast.add({ severity: 'error', summary: 'Error', detail: msg, life: 5000 })
    if (!(err instanceof DomainError)) console.error(err)
  }

  return {
    orders, isLoading, total, page, limit,
    load, createOrder, addItem, updateItem, removeItem, getItems, cancelOrder,
  }
}
