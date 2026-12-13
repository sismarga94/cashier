// ============================================================
// usePos composable — POS cashier terminal state
// Owns the active order, cart items, payment flow state.
// ============================================================
import { ref, computed, reactive } from 'vue'
import { useToast } from 'primevue/usetoast'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { OrderService } from '~/application/services/OrderService'
import type { PaymentService } from '~/application/services/PaymentService'
import type { ReceiptService } from '~/application/services/ReceiptService'
import type { ProductService } from '~/application/services/ProductService'
import type { StoreService } from '~/application/services/StoreService'
import type { Order, OrderItem, Payment } from '~/domain/entities/Order'
import type { Product, ProductCategory } from '~/domain/entities/Inventory'
import type { Store } from '~/domain/entities/Inventory'
import { useAuthStore } from '~/stores/authStore'
import { DomainError } from '~/domain/errors/DomainErrors'

export function usePos() {
  const toast     = useToast()
  const authStore = useAuthStore()

  // ── Active order state ─────────────────────────────────────
  const activeOrder  = ref<Order | null>(null)
  const cartItems    = ref<OrderItem[]>([])
  const isLoading    = ref(false)
  const isProcessing = ref(false)

  // ── Product browsing state ─────────────────────────────────
  const products       = ref<Product[]>([])
  const categories     = ref<ProductCategory[]>([])
  const selectedCatId  = ref<string | null>(null)
  const productSearch  = ref('')

  // ── Payment dialog state ───────────────────────────────────
  const showPaymentDialog = ref(false)
  const paymentMethod     = ref<'cash' | 'qris'>('cash')
  const cashReceived      = ref(0)
  const qrisPaymentId     = ref<string | null>(null)
  const qrisQrString      = ref('')
  const qrisConfirmed     = ref(false)
  const lastPayment       = ref<Payment | null>(null)

  // ── Order type dialog state ────────────────────────────────
  const showNewOrderDialog = ref(false)
  const orderTypeForm = reactive({
    orderType: 'dine_in' as 'dine_in' | 'take_away',
    tableNumber: '',
    customerName: '',
  })

  // ── Active store (for new orders) ─────────────────────────
  const activeStore = ref<Store | null>(null)

  // ── Computed totals ────────────────────────────────────────
  const grandTotal   = computed(() => activeOrder.value?.grandTotal   ?? 0)
  const changeAmount = computed(() => {
    if (paymentMethod.value !== 'cash') return 0
    const change = cashReceived.value - grandTotal.value
    return change >= 0 ? change : 0
  })

  const actor = computed(() => ({
    id:   authStore.currentUser?.userId ?? '',
    name: authStore.currentUser?.username,
  }))

  // ── Service accessors ──────────────────────────────────────
  function orderSvc():   OrderService   { return getServiceSync<OrderService>(TOKENS.OrderService) }
  function paymentSvc(): PaymentService { return getServiceSync<PaymentService>(TOKENS.PaymentService) }
  function receiptSvc(): ReceiptService { return getServiceSync<ReceiptService>(TOKENS.ReceiptService) }
  function productSvc(): ProductService { return getServiceSync<ProductService>(TOKENS.ProductService) }
  function storeSvc():   StoreService   { return getServiceSync<StoreService>(TOKENS.StoreService) }

  // ── Initialization ─────────────────────────────────────────

  async function initialize() {
    isLoading.value = true
    try {
      // Load active store
      const stores = await storeSvc().getAll(true)
      activeStore.value = stores[0] ?? null

      // Load categories and products
      categories.value = await productSvc().getAll(false).then(() => [])
      const { CategoryService } = await import('~/application/services/CategoryService')
      // Use service directly
      const catSvc = getServiceSync<import('~/application/services/CategoryService').CategoryService>(TOKENS.CategoryService)
      categories.value = await catSvc.getAll(true)

      await loadProducts()
    } catch (err) {
      toastError(err)
    } finally {
      isLoading.value = false
    }
  }

  async function loadProducts() {
    const all = await productSvc().getAll(true)
    products.value = selectedCatId.value
      ? all.filter(p => p.categoryId === selectedCatId.value)
      : all
  }

  // ── Category selection ─────────────────────────────────────

  async function selectCategory(catId: string | null) {
    selectedCatId.value = catId
    await loadProducts()
  }

  // ── Product search ─────────────────────────────────────────

  const filteredProducts = computed(() => {
    const q = productSearch.value.toLowerCase()
    if (!q) return products.value
    return products.value.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.code.toLowerCase().includes(q),
    )
  })

  // ── Order management ────────────────────────────────────────

  function openNewOrderDialog() {
    Object.assign(orderTypeForm, { orderType: 'dine_in', tableNumber: '', customerName: '' })
    showNewOrderDialog.value = true
  }

  async function startNewOrder() {
    if (!activeStore.value) {
      toast.add({ severity: 'warn', summary: 'No Active Store', detail: 'Please configure an active store first.', life: 4000 })
      return
    }

    isProcessing.value = true
    try {
      activeOrder.value = await orderSvc().createOrder({
        storeId:      activeStore.value.id,
        orderType:    orderTypeForm.orderType,
        tableNumber:  orderTypeForm.tableNumber || undefined,
        customerName: orderTypeForm.customerName || undefined,
        cashierId:    actor.value.id,
      })
      cartItems.value = []
      showNewOrderDialog.value = false
    } catch (err) {
      toastError(err)
    } finally {
      isProcessing.value = false
    }
  }

  async function addToCart(product: Product) {
    if (!activeOrder.value) {
      openNewOrderDialog()
      return
    }

    // Check if product already in cart — increase quantity
    const existing = cartItems.value.find(i => i.productId === product.id)
    if (existing) {
      await changeItemQty(existing.id, existing.quantity + 1)
      return
    }

    isProcessing.value = true
    try {
      const result = await orderSvc().addItem({
        orderId:   activeOrder.value.id,
        productId: product.id,
        quantity:  1,
      })
      activeOrder.value = result.order
      cartItems.value   = await orderSvc().getItems(activeOrder.value.id)
    } catch (err) {
      toastError(err)
    } finally {
      isProcessing.value = false
    }
  }

  async function changeItemQty(itemId: string, newQty: number) {
    if (!activeOrder.value) return
    if (newQty <= 0) {
      await removeFromCart(itemId)
      return
    }
    isProcessing.value = true
    try {
      activeOrder.value = await orderSvc().updateItem({ itemId, quantity: newQty })
      cartItems.value   = await orderSvc().getItems(activeOrder.value.id)
    } catch (err) {
      toastError(err)
    } finally {
      isProcessing.value = false
    }
  }

  async function removeFromCart(itemId: string) {
    if (!activeOrder.value) return
    isProcessing.value = true
    try {
      activeOrder.value = await orderSvc().removeItem(itemId)
      cartItems.value   = await orderSvc().getItems(activeOrder.value.id)
    } catch (err) {
      toastError(err)
    } finally {
      isProcessing.value = false
    }
  }

  // ── Payment ────────────────────────────────────────────────

  function openPayment() {
    if (!activeOrder.value || activeOrder.value.grandTotal === 0) {
      toast.add({ severity: 'warn', summary: 'Empty Order', detail: 'Add items before proceeding to payment.', life: 3000 })
      return
    }
    cashReceived.value  = activeOrder.value.grandTotal
    paymentMethod.value = 'cash'
    qrisPaymentId.value = null
    qrisQrString.value  = ''
    qrisConfirmed.value = false
    showPaymentDialog.value = true
  }

  async function processCashPayment() {
    if (!activeOrder.value) return
    isProcessing.value = true
    try {
      const result = await paymentSvc().processCashPayment({
        orderId:        activeOrder.value.id,
        receivedAmount: cashReceived.value,
        cashierId:      actor.value.id,
      })
      lastPayment.value  = result.payment
      activeOrder.value  = result.order
      cartItems.value    = []
      showPaymentDialog.value = false
      toast.add({ severity: 'success', summary: 'Payment Successful', detail: `Change: Rp ${changeAmount.value.toLocaleString('id-ID')}`, life: 5000 })
    } catch (err) {
      toastError(err)
    } finally {
      isProcessing.value = false
    }
  }

  async function initiateQrisPayment() {
    if (!activeOrder.value) return
    isProcessing.value = true
    try {
      const result = await paymentSvc().initiateQrisPayment({
        orderId:   activeOrder.value.id,
        cashierId: actor.value.id,
      })
      qrisPaymentId.value = result.payment.id
      qrisQrString.value  = result.qrString
      toast.add({ severity: 'info', summary: 'QRIS Ready', detail: 'Ask customer to scan QR code.', life: 3000 })
    } catch (err) {
      toastError(err)
    } finally {
      isProcessing.value = false
    }
  }

  async function confirmQrisPayment() {
    if (!qrisPaymentId.value) return
    isProcessing.value = true
    try {
      const result = await paymentSvc().confirmQrisPayment({
        paymentId:    qrisPaymentId.value,
        confirmedBy:  actor.value.id,
      })
      lastPayment.value  = result.payment
      activeOrder.value  = result.order
      cartItems.value    = []
      qrisConfirmed.value = true
      showPaymentDialog.value = false
      toast.add({ severity: 'success', summary: 'QRIS Payment Confirmed', life: 3000 })
    } catch (err) {
      toastError(err)
    } finally {
      isProcessing.value = false
    }
  }

  // ── Receipt ────────────────────────────────────────────────

  async function getReceiptHtml(order: Order, payment: Payment): Promise<string> {
    try {
      const items  = await orderSvc().getItems(order.id)
      const config = await receiptSvc().getConfig()
      config.storeName = order.storeName ?? ''
      return receiptSvc().generateHtml({ order, items, payment }, config)
    } catch (err) {
      toastError(err)
      return '<p>Receipt generation failed.</p>'
    }
  }

  async function printReceipt(orderId: string): Promise<void> {
    // Phase 5: open browser print dialog with HTML receipt
    if (!lastPayment.value) return
    const order = await orderSvc().getItems(orderId).then(() => activeOrder.value)
    if (!order || !lastPayment.value) return
    const html = await getReceiptHtml(order, lastPayment.value)
    const win  = window.open('', '_blank', 'width=400,height=600')
    if (win) {
      win.document.write(html)
      win.document.close()
      win.print()
    }
  }

  // ── Clear session ──────────────────────────────────────────

  function clearOrder() {
    activeOrder.value  = null
    cartItems.value    = []
    lastPayment.value  = null
    qrisPaymentId.value = null
    qrisQrString.value  = ''
  }

  function toastError(err: unknown) {
    const msg = err instanceof DomainError ? err.message : 'An unexpected error occurred'
    toast.add({ severity: 'error', summary: 'Error', detail: msg, life: 5000 })
    if (!(err instanceof DomainError)) console.error(err)
  }

  return {
    // State
    activeOrder, cartItems, isLoading, isProcessing,
    products, filteredProducts, categories, selectedCatId, productSearch,
    showPaymentDialog, paymentMethod, cashReceived, changeAmount,
    qrisPaymentId, qrisQrString, qrisConfirmed,
    lastPayment, activeStore,
    showNewOrderDialog, orderTypeForm,
    grandTotal,
    // Actions
    initialize, loadProducts, selectCategory,
    openNewOrderDialog, startNewOrder,
    addToCart, changeItemQty, removeFromCart,
    openPayment, processCashPayment, initiateQrisPayment, confirmQrisPayment,
    getReceiptHtml, printReceipt, clearOrder,
  }
}
