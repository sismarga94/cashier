<template>
  <div>
    <PageHeader title="Orders" subtitle="View and manage order history" />

    <!-- Filters -->
    <div class="filters-bar">
      <IconField class="filters-bar__search">
        <InputIcon class="pi pi-search" />
        <InputText v-model="searchQuery" placeholder="Search order no, customer..." @input="onSearch" />
      </IconField>

      <Select
        v-model="filterStatus"
        :options="statusOptions"
        option-label="label"
        option-value="value"
        placeholder="All Statuses"
        class="filters-bar__select"
        @change="loadData"
      />

      <Select
        v-model="filterPayment"
        :options="paymentOptions"
        option-label="label"
        option-value="value"
        placeholder="All Payments"
        class="filters-bar__select"
        @change="loadData"
      />

      <div class="filters-bar__dates">
        <DatePicker v-model="dateFrom" placeholder="From" date-format="dd/mm/yy" show-button-bar @date-select="loadData" />
        <DatePicker v-model="dateTo"   placeholder="To"   date-format="dd/mm/yy" show-button-bar @date-select="loadData" />
      </div>
    </div>

    <!-- Table -->
    <div class="card-surface">
      <DataTable :value="orders" :loading="isLoading" striped-rows data-key="id" responsive-layout="scroll">
        <template #empty>
          <EmptyState title="No orders found" description="No orders match your filters." />
        </template>

        <Column field="orderNumber" header="Order No" sortable>
          <template #body="{ data }">
            <span class="order-number" @click="viewDetail(data)">{{ data.orderNumber }}</span>
          </template>
        </Column>

        <Column field="orderDate" header="Date & Time" sortable style="width: 160px">
          <template #body="{ data }">{{ formatDateTime(data.orderDate) }}</template>
        </Column>

        <Column field="orderType" header="Type" style="width: 110px">
          <template #body="{ data }">
            <Tag
              :value="data.orderType === 'dine_in' ? 'Dine In' : 'Take Away'"
              :severity="data.orderType === 'dine_in' ? 'info' : 'secondary'"
            />
          </template>
        </Column>

        <Column field="tableNumber" header="Table" style="width: 80px">
          <template #body="{ data }">{{ data.tableNumber ?? '—' }}</template>
        </Column>

        <Column field="cashierName" header="Cashier" />

        <Column field="grandTotal" header="Total" sortable style="width: 130px">
          <template #body="{ data }">
            <span class="amount">{{ formatRp(data.grandTotal) }}</span>
          </template>
        </Column>

        <Column field="paymentStatus" header="Payment" style="width: 110px">
          <template #body="{ data }">
            <StatusBadge :value="data.paymentStatus" :dot="true">
              {{ paymentLabel(data.paymentStatus) }}
            </StatusBadge>
          </template>
        </Column>

        <Column field="orderStatus" header="Status" style="width: 120px">
          <template #body="{ data }">
            <StatusBadge :value="data.orderStatus" :dot="true">
              {{ statusLabel(data.orderStatus) }}
            </StatusBadge>
          </template>
        </Column>

        <Column header="Actions" style="width: 100px">
          <template #body="{ data }">
            <div class="row-actions">
              <Button icon="pi pi-eye" text size="small" aria-label="View" @click="viewDetail(data)" />
              <Button
                v-if="canCancel(data)"
                icon="pi pi-times-circle"
                text size="small"
                severity="danger"
                aria-label="Cancel"
                @click="openCancel(data)"
              />
            </div>
          </template>
        </Column>
      </DataTable>

      <Paginator
        v-if="total > limit"
        :rows="limit"
        :total-records="total"
        :first="(page - 1) * limit"
        @page="onPageChange"
      />
    </div>

    <!-- Order Detail Dialog -->
    <Dialog
      v-model:visible="showDetail"
      :header="`Order — ${selectedOrder?.orderNumber}`"
      :style="{ width: '600px' }"
      modal
    >
      <div v-if="selectedOrder" class="order-detail">
        <div class="order-detail__meta">
          <div class="meta-row"><span>Date</span><span>{{ formatDateTime(selectedOrder.orderDate) }}</span></div>
          <div class="meta-row"><span>Type</span><span>{{ selectedOrder.orderType === 'dine_in' ? 'Dine In' : 'Take Away' }}</span></div>
          <div v-if="selectedOrder.tableNumber"  class="meta-row"><span>Table</span><span>{{ selectedOrder.tableNumber }}</span></div>
          <div v-if="selectedOrder.customerName" class="meta-row"><span>Customer</span><span>{{ selectedOrder.customerName }}</span></div>
          <div class="meta-row"><span>Cashier</span><span>{{ selectedOrder.cashierName }}</span></div>
          <div class="meta-row"><span>Store</span><span>{{ selectedOrder.storeName }}</span></div>
        </div>

        <DataTable :value="detailItems" data-key="id" class="detail-table">
          <Column field="productName" header="Item" />
          <Column field="quantity"    header="Qty" style="width: 60px" />
          <Column field="unitPrice"   header="Price" style="width: 110px">
            <template #body="{ data }">{{ formatRp(data.unitPrice) }}</template>
          </Column>
          <Column field="subtotal"    header="Subtotal" style="width: 110px">
            <template #body="{ data }">{{ formatRp(data.subtotal) }}</template>
          </Column>
        </DataTable>

        <div class="order-totals">
          <div class="totals-row"><span>Subtotal</span><span>{{ formatRp(selectedOrder.subtotal) }}</span></div>
          <div v-if="selectedOrder.discountAmount > 0" class="totals-row totals-row--discount"><span>Discount</span><span>-{{ formatRp(selectedOrder.discountAmount) }}</span></div>
          <div v-if="selectedOrder.taxAmount > 0"            class="totals-row"><span>Tax ({{ selectedOrder.taxPercent }}%)</span><span>{{ formatRp(selectedOrder.taxAmount) }}</span></div>
          <div v-if="selectedOrder.serviceChargeAmount > 0"  class="totals-row"><span>Service ({{ selectedOrder.serviceChargePercent }}%)</span><span>{{ formatRp(selectedOrder.serviceChargeAmount) }}</span></div>
          <div class="totals-row totals-row--total"><span>TOTAL</span><span>{{ formatRp(selectedOrder.grandTotal) }}</span></div>
        </div>
      </div>
      <template #footer>
        <Button label="Close" @click="showDetail = false" />
      </template>
    </Dialog>

    <!-- Cancel Dialog -->
    <Dialog
      v-model:visible="showCancelDialog"
      header="Cancel Order"
      :style="{ width: '400px' }"
      modal
    >
      <div class="dialog-form">
        <p class="cancel-warning">
          Cancel order <strong>{{ cancelTarget?.orderNumber }}</strong>?
        </p>
        <div class="form-field">
          <label for="cancel-reason">Reason <span class="required">*</span></label>
          <Textarea id="cancel-reason" v-model="cancelReason" rows="2" auto-resize />
        </div>
      </div>
      <template #footer>
        <Button label="Keep Order" text @click="showCancelDialog = false" />
        <Button label="Cancel Order" severity="danger" :loading="isSaving" @click="submitCancel" />
      </template>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import Paginator from 'primevue/paginator'
import DatePicker from 'primevue/datepicker'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import { useOrders } from '~/composables/useOrders'
import { useAuthStore } from '~/stores/authStore'
import type { Order, OrderItem } from '~/domain/entities/Order'

defineOptions({ name: 'OrdersPage' })
definePageMeta({ middleware: 'auth' })

const authStore = useAuthStore()
const { orders, isLoading, total, page, limit, load, getItems, cancelOrder } = useOrders()

const searchQuery  = ref('')
const filterStatus  = ref<string | null>(null)
const filterPayment = ref<string | null>(null)
const dateFrom      = ref<Date | null>(null)
const dateTo        = ref<Date | null>(null)

const statusOptions = [
  { label: 'All Statuses',  value: null },
  { label: 'Draft',         value: 'draft' },
  { label: 'Pending',       value: 'pending' },
  { label: 'Processing',    value: 'processing' },
  { label: 'Completed',     value: 'completed' },
  { label: 'Cancelled',     value: 'cancelled' },
]

const paymentOptions = [
  { label: 'All Payments', value: null },
  { label: 'Unpaid',       value: 'unpaid' },
  { label: 'Paid',         value: 'paid' },
  { label: 'Partial',      value: 'partial' },
]

let searchTimer: ReturnType<typeof setTimeout>
function onSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadData(), 400)
}

async function loadData() {
  page.value = 1
  await load({
    orderStatus:   filterStatus.value  || undefined,
    paymentStatus: filterPayment.value || undefined,
    dateFrom:      dateFrom.value ? dateFrom.value.toISOString().split('T')[0] : undefined,
    dateTo:        dateTo.value   ? `${dateTo.value.toISOString().split('T')[0]}T23:59:59` : undefined,
    search:        searchQuery.value || undefined,
  })
}

function onPageChange(e: { page: number }) {
  page.value = e.page + 1
  loadData()
}

// --- Detail dialog ---
const showDetail    = ref(false)
const selectedOrder = ref<Order | null>(null)
const detailItems   = ref<OrderItem[]>([])

async function viewDetail(order: Order) {
  selectedOrder.value = order
  detailItems.value   = await getItems(order.id)
  showDetail.value    = true
}

// --- Cancel dialog ---
const showCancelDialog = ref(false)
const cancelTarget     = ref<Order | null>(null)
const cancelReason     = ref('')
const isSaving         = ref(false)

function canCancel(order: Order): boolean {
  return order.orderStatus !== 'cancelled' && order.orderStatus !== 'completed' && order.paymentStatus !== 'paid'
}

function openCancel(order: Order) {
  cancelTarget.value = order
  cancelReason.value = ''
  showCancelDialog.value = true
}

async function submitCancel() {
  if (!cancelTarget.value || !cancelReason.value.trim()) return
  isSaving.value = true
  const result = await cancelOrder({
    orderId:     cancelTarget.value.id,
    reason:      cancelReason.value,
    cancelledBy: authStore.currentUser?.userId ?? '',
  })
  isSaving.value = false
  if (result) { showCancelDialog.value = false; await loadData() }
}

// --- Helpers ---
function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function formatRp(n: number) {
  return `Rp ${n.toLocaleString('id-ID')}`
}

function statusLabel(s: string) {
  const map: Record<string, string> = { draft: 'Draft', pending: 'Pending', processing: 'Processing', completed: 'Completed', cancelled: 'Cancelled' }
  return map[s] ?? s
}

function paymentLabel(s: string) {
  const map: Record<string, string> = { unpaid: 'Unpaid', partial: 'Partial', paid: 'Paid', refunded: 'Refunded', voided: 'Voided' }
  return map[s] ?? s
}

onMounted(() => loadData())
</script>

<style lang="scss" scoped>
.filters-bar {
  @include flex-start;
  gap: $space-3;
  flex-wrap: wrap;
  margin-bottom: $space-4;

  &__search { flex: 1; min-width: 220px; }
  &__select { min-width: 150px; }

  &__dates {
    @include flex-start;
    gap: $space-2;
    :deep(.p-datepicker-input) { width: 130px; }
  }
}

.card-surface {
  @include card;
  overflow: hidden;
}

.order-number {
  color: $color-primary;
  font-weight: $font-semibold;
  cursor: pointer;
  &:hover { text-decoration: underline; }
}

.amount { font-weight: $font-semibold; }

.row-actions { @include flex-start; gap: $space-1; }

.order-detail {
  display: flex;
  flex-direction: column;
  gap: $space-4;

  &__meta {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: $space-2;
    padding: $space-3;
    background: $color-surface;
    border-radius: $radius-md;
  }
}

.meta-row {
  display: flex;
  justify-content: space-between;
  font-size: $text-sm;

  span:first-child { color: $color-text-muted; }
  span:last-child  { font-weight: $font-medium; }
}

.detail-table { margin: 0; }

.order-totals {
  border-top: 1px solid $color-border;
  padding-top: $space-3;
}

.totals-row {
  @include flex-start;
  justify-content: space-between;
  padding: $space-1 0;
  font-size: $text-sm;
  color: $color-text-secondary;

  &--discount { color: $color-danger; }

  &--total {
    font-size: $text-base;
    font-weight: $font-bold;
    color: $color-text;
    border-top: 1px solid $color-border;
    padding-top: $space-2;
    margin-top: $space-1;
  }
}

.dialog-form { display: flex; flex-direction: column; gap: $space-4; }

.cancel-warning {
  font-size: $text-sm;
  color: $color-text;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: $space-2;

  label { font-size: $text-sm; font-weight: $font-medium; }
  .required { color: $color-danger; }

  :deep(.p-textarea) { width: 100%; }
}
</style>
