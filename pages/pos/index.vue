<template>
  <div class="pos-shell">

    <!-- Left: Product Selection Panel -->
    <section class="pos-products" aria-label="Product selection">
      <!-- Search -->
      <div class="pos-products__search">
        <IconField>
          <InputIcon class="pi pi-search" />
          <InputText
            v-model="productSearch"
            placeholder="Search products..."
            class="pos-products__search-input"
          />
        </IconField>
      </div>

      <!-- Category tabs -->
      <div class="pos-categories" role="tablist" aria-label="Product categories">
        <button
          role="tab"
          :aria-selected="selectedCatId === null"
          class="pos-cat-btn"
          :class="{ 'pos-cat-btn--active': selectedCatId === null }"
          @click="selectCategory(null)"
        >
          All
        </button>
        <button
          v-for="cat in categories"
          :key="cat.id"
          role="tab"
          :aria-selected="selectedCatId === cat.id"
          class="pos-cat-btn"
          :class="{ 'pos-cat-btn--active': selectedCatId === cat.id }"
          :style="{ '--cat-color': cat.color }"
          @click="selectCategory(cat.id)"
        >
          <i :class="cat.icon" class="pos-cat-btn__icon" aria-hidden="true" />
          {{ cat.name }}
        </button>
      </div>

      <!-- Product Grid -->
      <div v-if="isLoading" class="pos-grid-loading">
        <i class="pi pi-spin pi-spinner" /> Loading products...
      </div>

      <div v-else-if="filteredProducts.length === 0" class="pos-empty">
        <i class="pi pi-inbox" />
        <p>No products found</p>
      </div>

      <div v-else class="pos-product-grid" role="list">
        <button
          v-for="product in filteredProducts"
          :key="product.id"
          class="pos-product-card"
          :class="{ 'pos-product-card--low-stock': product.stock <= product.minimumStock && product.minimumStock > 0 }"
          :disabled="product.stock === 0"
          role="listitem"
          :aria-label="`Add ${product.name} to cart`"
          @click="addToCart(product)"
        >
          <span class="pos-product-card__code">{{ product.code }}</span>
          <span class="pos-product-card__name">{{ product.name }}</span>
          <span class="pos-product-card__price">{{ formatRp(product.sellingPrice) }}</span>
          <span class="pos-product-card__stock">
            <span v-if="product.stock === 0" class="stock-out">Out of stock</span>
            <span v-else>Stok: {{ product.stock }}</span>
          </span>
        </button>
      </div>
    </section>

    <!-- Right: Cart & Order Summary -->
    <section class="pos-cart" aria-label="Shopping cart">
      <!-- Cart header -->
      <div class="pos-cart__header">
        <div>
          <h2 class="pos-cart__title">
            <span v-if="activeOrder">{{ activeOrder.orderNumber }}</span>
            <span v-else>New Order</span>
          </h2>
          <p v-if="activeOrder" class="pos-cart__meta">
            {{ activeOrder.orderType === 'dine_in' ? 'Dine In' : 'Take Away' }}
            <span v-if="activeOrder.tableNumber"> · Table {{ activeOrder.tableNumber }}</span>
            <span v-if="activeOrder.customerName"> · {{ activeOrder.customerName }}</span>
          </p>
        </div>
        <div class="pos-cart__header-actions">
          <Button
            icon="pi pi-plus"
            label="New"
            size="small"
            outlined
            @click="openNewOrderDialog"
          />
          <Button
            v-if="activeOrder"
            icon="pi pi-trash"
            size="small"
            severity="danger"
            text
            aria-label="Clear order"
            @click="confirmClearOrder"
          />
        </div>
      </div>

      <!-- Cart items -->
      <div class="pos-cart__items" role="list">
        <div v-if="cartItems.length === 0" class="pos-cart__empty">
          <i class="pi pi-shopping-cart" aria-hidden="true" />
          <p>Cart is empty</p>
          <p class="pos-cart__empty-hint">Select products from the left panel</p>
        </div>

        <div
          v-for="item in cartItems"
          :key="item.id"
          class="cart-item"
          role="listitem"
        >
          <div class="cart-item__info">
            <p class="cart-item__name">{{ item.productName }}</p>
            <p class="cart-item__price">{{ formatRp(item.unitPrice) }} each</p>
          </div>
          <div class="cart-item__qty">
            <Button
              icon="pi pi-minus"
              text
              size="small"
              :disabled="isProcessing"
              aria-label="Decrease quantity"
              @click="changeItemQty(item.id, item.quantity - 1)"
            />
            <span class="cart-item__qty-value">{{ item.quantity }}</span>
            <Button
              icon="pi pi-plus"
              text
              size="small"
              :disabled="isProcessing"
              aria-label="Increase quantity"
              @click="changeItemQty(item.id, item.quantity + 1)"
            />
          </div>
          <span class="cart-item__subtotal">{{ formatRp(item.subtotal) }}</span>
        </div>
      </div>

      <!-- Order Summary -->
      <div class="pos-summary" aria-label="Order summary">
        <div class="pos-summary__row">
          <span>Subtotal</span>
          <span>{{ formatRp(activeOrder?.subtotal ?? 0) }}</span>
        </div>
        <div v-if="(activeOrder?.discountAmount ?? 0) > 0" class="pos-summary__row pos-summary__row--discount">
          <span>Discount</span>
          <span>-{{ formatRp(activeOrder!.discountAmount) }}</span>
        </div>
        <div v-if="(activeOrder?.taxAmount ?? 0) > 0" class="pos-summary__row">
          <span>Tax ({{ activeOrder?.taxPercent }}%)</span>
          <span>{{ formatRp(activeOrder!.taxAmount) }}</span>
        </div>
        <div v-if="(activeOrder?.serviceChargeAmount ?? 0) > 0" class="pos-summary__row">
          <span>Service ({{ activeOrder?.serviceChargePercent }}%)</span>
          <span>{{ formatRp(activeOrder!.serviceChargeAmount) }}</span>
        </div>
        <div class="pos-summary__total">
          <span>TOTAL</span>
          <span>{{ formatRp(grandTotal) }}</span>
        </div>
      </div>

      <!-- Payment button -->
      <Button
        label="Process Payment"
        icon="pi pi-credit-card"
        class="pos-pay-btn"
        :disabled="cartItems.length === 0 || isProcessing"
        :loading="isProcessing"
        @click="openPayment"
      />
    </section>

    <!-- New Order Dialog -->
    <Dialog
      v-model:visible="showNewOrderDialog"
      header="New Order"
      :style="{ width: '380px' }"
      modal
    >
      <form class="dialog-form" @submit.prevent="startNewOrder">
        <div class="form-field">
          <label>Order Type</label>
          <SelectButton
            v-model="orderTypeForm.orderType"
            :options="[{ label: 'Dine In', value: 'dine_in' }, { label: 'Take Away', value: 'take_away' }]"
            option-label="label"
            option-value="value"
          />
        </div>
        <div v-if="orderTypeForm.orderType === 'dine_in'" class="form-field">
          <label for="table-no">Table Number</label>
          <InputText id="table-no" v-model="orderTypeForm.tableNumber" placeholder="e.g. T01" />
        </div>
        <div class="form-field">
          <label for="cust-name">Customer Name</label>
          <InputText id="cust-name" v-model="orderTypeForm.customerName" placeholder="Optional" />
        </div>
      </form>
      <template #footer>
        <Button label="Cancel" text @click="showNewOrderDialog = false" />
        <Button label="Start Order" :loading="isProcessing" @click="startNewOrder" />
      </template>
    </Dialog>

    <!-- Payment Dialog -->
    <Dialog
      v-model:visible="showPaymentDialog"
      header="Process Payment"
      :style="{ width: '480px' }"
      modal
    >
      <div class="payment-dialog">
        <!-- Method selector -->
        <div class="payment-dialog__method">
          <button
            class="pay-method-btn"
            :class="{ 'pay-method-btn--active': paymentMethod === 'cash' }"
            @click="paymentMethod = 'cash'; qrisPaymentId = null; qrisQrString = ''"
          >
            <i class="pi pi-money-bill" />
            <span>Cash</span>
          </button>
          <button
            class="pay-method-btn"
            :class="{ 'pay-method-btn--active': paymentMethod === 'qris' }"
            @click="paymentMethod = 'qris'"
          >
            <i class="pi pi-qrcode" />
            <span>QRIS</span>
          </button>
        </div>

        <!-- Total due -->
        <div class="payment-dialog__total">
          <span class="payment-dialog__total-label">Total Due</span>
          <span class="payment-dialog__total-amount">{{ formatRp(grandTotal) }}</span>
        </div>

        <!-- Cash -->
        <template v-if="paymentMethod === 'cash'">
          <div class="form-field">
            <label for="cash-received">Cash Received (Rp)</label>
            <InputNumber
              id="cash-received"
              v-model="cashReceived"
              :min="grandTotal"
              locale="id-ID"
              class="cash-input"
            />
          </div>
          <div class="payment-dialog__change">
            <span>Change</span>
            <span class="payment-dialog__change-amount">{{ formatRp(changeAmount) }}</span>
          </div>
          <!-- Quick amount buttons -->
          <div class="quick-amounts">
            <Button
              v-for="amt in quickAmounts"
              :key="amt"
              :label="formatRpShort(amt)"
              size="small"
              outlined
              @click="cashReceived = amt"
            />
          </div>
        </template>

        <!-- QRIS -->
        <template v-else-if="paymentMethod === 'qris'">
          <div v-if="!qrisPaymentId" class="qris-initiate">
            <Button
              label="Generate QR Code"
              icon="pi pi-qrcode"
              :loading="isProcessing"
              @click="initiateQrisPayment"
            />
          </div>
          <div v-else class="qris-display">
            <div class="qris-box" aria-label="QRIS QR Code">
              <div class="qris-placeholder">
                <i class="pi pi-qrcode qris-placeholder__icon" />
                <p class="qris-placeholder__text">{{ qrisQrString }}</p>
                <p class="qris-placeholder__hint">Ask customer to scan with any QRIS app</p>
              </div>
            </div>
            <p class="qris-info">After customer scans and pays, confirm below.</p>
          </div>
        </template>
      </div>

      <template #footer>
        <Button label="Cancel" text @click="showPaymentDialog = false" />
        <template v-if="paymentMethod === 'cash'">
          <Button
            label="Confirm Cash Payment"
            icon="pi pi-check"
            :loading="isProcessing"
            :disabled="cashReceived < grandTotal"
            @click="processCashPayment"
          />
        </template>
        <template v-else-if="paymentMethod === 'qris' && qrisPaymentId">
          <Button
            label="Confirm QRIS Paid"
            icon="pi pi-check"
            severity="success"
            :loading="isProcessing"
            @click="confirmQrisPayment"
          />
        </template>
      </template>
    </Dialog>

    <!-- Receipt Preview Dialog (shown after payment) -->
    <Dialog
      v-model:visible="showReceiptDialog"
      header="Receipt"
      :style="{ width: '340px' }"
      modal
    >
      <!-- eslint-disable-next-line vue/no-v-html -->
      <div class="receipt-preview" v-html="receiptHtml" />
      <template #footer>
        <Button label="Close" text @click="onCloseReceipt" />
        <Button label="Print" icon="pi pi-print" @click="doPrint" />
      </template>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import InputNumber from 'primevue/inputnumber'
import SelectButton from 'primevue/selectbutton'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import { useConfirm } from 'primevue/useconfirm'
import { usePos } from '~/composables/usePos'

defineOptions({ name: 'PosPage' })
definePageMeta({ middleware: 'auth', layout: 'cashier' })

const confirm = useConfirm()

const {
  activeOrder, cartItems, isLoading, isProcessing,
  filteredProducts, categories, selectedCatId, productSearch,
  showPaymentDialog, paymentMethod, cashReceived, changeAmount,
  qrisPaymentId, qrisQrString,
  lastPayment, grandTotal,
  showNewOrderDialog, orderTypeForm,
  initialize, selectCategory,
  openNewOrderDialog, startNewOrder,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  addToCart, changeItemQty, removeFromCart,
  openPayment, processCashPayment, initiateQrisPayment, confirmQrisPayment,
  getReceiptHtml, clearOrder,
} = usePos()

// ── Receipt preview ────────────────────────────────────────
const showReceiptDialog = ref(false)
const receiptHtml       = ref('')

watch(lastPayment, async (payment) => {
  if (!payment || !activeOrder.value) return
  receiptHtml.value = await getReceiptHtml(activeOrder.value, payment)
  showReceiptDialog.value = true
})

function onCloseReceipt() {
  showReceiptDialog.value = false
  clearOrder()
}

function doPrint() {
  const win = window.open('', '_blank', 'width=400,height=600')
  if (win) {
    win.document.write(receiptHtml.value)
    win.document.close()
    win.print()
  }
}

// ── Clear order confirm ────────────────────────────────────
function confirmClearOrder() {
  confirm.require({
    message: 'Clear the current order? This cannot be undone.',
    header:  'Clear Order',
    icon:    'pi pi-exclamation-triangle',
    accept:  () => clearOrder(),
  })
}

// ── Quick amounts ──────────────────────────────────────────
const quickAmounts = computed(() => {
  const gt = grandTotal.value
  const steps = [1000, 2000, 5000, 10000, 20000, 50000, 100000]
  const amounts: number[] = []
  // Exact amount
  amounts.push(gt)
  // Round up to nearest step
  for (const step of steps) {
    const rounded = Math.ceil(gt / step) * step
    if (rounded > gt && !amounts.includes(rounded)) {
      amounts.push(rounded)
    }
    if (amounts.length >= 5) break
  }
  return amounts.slice(0, 5)
})

// ── Helpers ────────────────────────────────────────────────
function formatRp(n: number): string {
  return `Rp ${n.toLocaleString('id-ID')}`
}

function formatRpShort(n: number): string {
  if (n >= 1_000_000) return `${n / 1_000_000}jt`
  if (n >= 1_000)     return `${n / 1_000}rb`
  return String(n)
}

onMounted(() => initialize())
</script>

<style lang="scss" scoped>
.pos-shell {
  display: flex;
  height: 100vh;
  overflow: hidden;
  background: $color-bg;
}

// ── Product panel ──────────────────────────────────────────

.pos-products {
  flex: 1;
  display: flex;
  flex-direction: column;
  border-right: 1px solid $color-border;
  overflow: hidden;

  &__search {
    padding: $space-3;
    border-bottom: 1px solid $color-border;
  }

  &__search-input { width: 100%; }
}

.pos-categories {
  @include flex-start;
  gap: $space-2;
  padding: $space-2 $space-3;
  border-bottom: 1px solid $color-border;
  overflow-x: auto;
  flex-shrink: 0;
  scrollbar-width: none;
  &::-webkit-scrollbar { display: none; }
}

.pos-cat-btn {
  @include flex-center;
  gap: $space-1;
  padding: $space-2 $space-3;
  border-radius: $radius-full;
  border: 1px solid $color-border;
  background: $color-bg;
  color: $color-text-secondary;
  font-size: $text-sm;
  font-weight: $font-medium;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;

  &__icon { font-size: $text-sm; }

  &--active {
    background: var(--cat-color, #{$color-primary});
    color: #fff;
    border-color: transparent;
  }

  &:not(&--active):hover {
    background: $color-surface;
    border-color: $color-primary;
    color: $color-primary;
  }
}

.pos-product-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: $space-3;
  padding: $space-3;
  overflow-y: auto;
  flex: 1;
}

.pos-product-card {
  @include card;
  display: flex;
  flex-direction: column;
  gap: $space-1;
  padding: $space-3;
  cursor: pointer;
  transition: transform 0.1s, box-shadow 0.1s;
  border: 1px solid $color-border;
  text-align: left;

  &:not(:disabled):hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgb(0 0 0 / 10%);
    border-color: $color-primary;
  }

  &:active:not(:disabled) { transform: translateY(0); }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  &--low-stock {
    border-color: rgb(245 158 11 / 40%);
    background: rgb(245 158 11 / 5%);
  }

  &__code {
    font-size: $text-xs;
    color: $color-text-muted;
    font-family: monospace;
  }

  &__name {
    font-size: $text-sm;
    font-weight: $font-semibold;
    color: $color-text;
    line-height: 1.3;
  }

  &__price {
    font-size: $text-sm;
    font-weight: $font-bold;
    color: $color-primary;
    margin-top: auto;
  }

  &__stock {
    font-size: $text-xs;
    color: $color-text-muted;
  }
}

.stock-out { color: $color-danger; font-weight: $font-semibold; }

.pos-grid-loading,
.pos-empty {
  @include flex-center;
  flex-direction: column;
  gap: $space-2;
  padding: $space-8;
  color: $color-text-muted;

  i { font-size: 2rem; }
  p { font-size: $text-sm; }
}

// ── Cart panel ─────────────────────────────────────────────

.pos-cart {
  width: 340px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: $color-surface;
  overflow: hidden;

  &__header {
    @include flex-start;
    justify-content: space-between;
    padding: $space-4;
    border-bottom: 1px solid $color-border;
  }

  &__header-actions { @include flex-start; gap: $space-2; }

  &__title {
    font-size: $text-base;
    font-weight: $font-semibold;
    color: $color-text;
  }

  &__meta {
    font-size: $text-xs;
    color: $color-text-muted;
    margin-top: $space-1;
  }

  &__items {
    flex: 1;
    overflow-y: auto;
    padding: $space-2 $space-3;
  }

  &__empty {
    @include flex-center;
    flex-direction: column;
    gap: $space-2;
    padding: $space-8;
    color: $color-text-muted;

    i { font-size: 2.5rem; opacity: 0.3; }
    p { font-size: $text-sm; }
  }

  &__empty-hint { font-size: $text-xs !important; opacity: 0.6; }
}

.cart-item {
  @include flex-start;
  gap: $space-2;
  padding: $space-2 0;
  border-bottom: 1px solid $color-border-light;

  &__info { flex: 1; min-width: 0; }

  &__name {
    font-size: $text-sm;
    font-weight: $font-medium;
    color: $color-text;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__price { font-size: $text-xs; color: $color-text-muted; }

  &__qty {
    @include flex-center;
    gap: $space-1;
  }

  &__qty-value {
    min-width: 24px;
    text-align: center;
    font-weight: $font-semibold;
    font-size: $text-sm;
  }

  &__subtotal {
    font-size: $text-sm;
    font-weight: $font-semibold;
    color: $color-text;
    white-space: nowrap;
  }
}

// ── Summary & Pay button ───────────────────────────────────

.pos-summary {
  padding: $space-3 $space-4;
  border-top: 1px solid $color-border;
  background: $color-bg;

  &__row {
    @include flex-start;
    justify-content: space-between;
    padding: $space-1 0;
    font-size: $text-sm;
    color: $color-text-secondary;

    &--discount { color: $color-danger; }
  }

  &__total {
    @include flex-start;
    justify-content: space-between;
    padding: $space-2 0;
    font-size: $text-lg;
    font-weight: $font-bold;
    color: $color-text;
    border-top: 2px solid $color-border;
    margin-top: $space-2;
  }
}

.pos-pay-btn {
  margin: $space-3 $space-4;
  width: calc(100% - #{$space-4 * 2});
  font-size: $text-base !important;
  padding: $space-4 !important;
}

// ── Payment dialog ─────────────────────────────────────────

.payment-dialog {
  display: flex;
  flex-direction: column;
  gap: $space-4;

  &__method {
    @include flex-center;
    gap: $space-3;
  }

  &__total {
    @include flex-center;
    flex-direction: column;
    padding: $space-4;
    background: $color-surface;
    border-radius: $radius-lg;
    border: 1px solid $color-border;
  }

  &__total-label { font-size: $text-sm; color: $color-text-muted; }

  &__total-amount {
    font-size: 2rem;
    font-weight: $font-bold;
    color: $color-text;
  }

  &__change {
    @include flex-start;
    justify-content: space-between;
    padding: $space-3;
    background: rgb(34 197 94 / 8%);
    border-radius: $radius-md;
    font-size: $text-sm;
    font-weight: $font-medium;
    color: #15803d;
  }

  &__change-amount { font-size: $text-base; font-weight: $font-bold; }
}

.pay-method-btn {
  flex: 1;
  @include flex-center;
  flex-direction: column;
  gap: $space-2;
  padding: $space-4;
  border: 2px solid $color-border;
  border-radius: $radius-lg;
  background: $color-bg;
  cursor: pointer;
  transition: all 0.15s;
  font-size: $text-sm;
  color: $color-text-secondary;

  i { font-size: 1.5rem; }

  &--active {
    border-color: $color-primary;
    background: $color-primary-light;
    color: $color-primary-dark;
    font-weight: $font-semibold;
  }

  &:hover:not(&--active) {
    border-color: $color-primary;
  }
}

.cash-input { width: 100% !important; }

:deep(.cash-input .p-inputnumber-input) { font-size: $text-xl; text-align: right; }

.quick-amounts {
  @include flex-start;
  flex-wrap: wrap;
  gap: $space-2;
}

.qris-box {
  display: flex;
  justify-content: center;
}

.qris-placeholder {
  @include flex-center;
  flex-direction: column;
  gap: $space-2;
  padding: $space-6;
  border: 2px dashed $color-border;
  border-radius: $radius-lg;
  text-align: center;
  width: 100%;

  &__icon { font-size: 4rem; color: $color-text-muted; }

  &__text {
    font-size: $text-xs;
    color: $color-text-muted;
    word-break: break-all;
    max-width: 200px;
    font-family: monospace;
  }

  &__hint { font-size: $text-xs; color: $color-text-muted; font-style: italic; }
}

.qris-initiate { @include flex-center; padding: $space-4; }
.qris-info { font-size: $text-sm; color: $color-text-muted; text-align: center; }

.form-field {
  display: flex;
  flex-direction: column;
  gap: $space-2;

  label { font-size: $text-sm; font-weight: $font-medium; color: $color-text; }
  :deep(.p-inputtext), :deep(.p-inputnumber) { width: 100%; }
  :deep(.p-inputnumber-input) { width: 100%; }
}

.dialog-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}

.receipt-preview {
  overflow-x: auto;
  max-height: 60vh;
}
</style>
