<template>
  <div>
    <PageHeader title="Payments" subtitle="View payment transactions" />

    <!-- Summary cards -->
    <div class="summary-cards">
      <div class="summary-card">
        <i class="pi pi-money-bill summary-card__icon summary-card__icon--cash" aria-hidden="true" />
        <div>
          <p class="summary-card__label">Total Cash</p>
          <p class="summary-card__value">{{ formatRp(totalCash) }}</p>
        </div>
      </div>
      <div class="summary-card">
        <i class="pi pi-qrcode summary-card__icon summary-card__icon--qris" aria-hidden="true" />
        <div>
          <p class="summary-card__label">Total QRIS</p>
          <p class="summary-card__value">{{ formatRp(totalQris) }}</p>
        </div>
      </div>
      <div class="summary-card">
        <i class="pi pi-credit-card summary-card__icon summary-card__icon--total" aria-hidden="true" />
        <div>
          <p class="summary-card__label">Grand Total</p>
          <p class="summary-card__value">{{ formatRp(totalCash + totalQris) }}</p>
        </div>
      </div>
    </div>

    <!-- Filters -->
    <div class="filters-bar">
      <IconField class="filters-bar__search">
        <InputIcon class="pi pi-search" />
        <InputText v-model="searchQuery" placeholder="Search order no, reference..." @input="onSearch" />
      </IconField>

      <Select
        v-model="filterMethod"
        :options="methodOptions"
        option-label="label"
        option-value="value"
        placeholder="All Methods"
        class="filters-bar__select"
        @change="loadData"
      />

      <Select
        v-model="filterStatus"
        :options="statusOptions"
        option-label="label"
        option-value="value"
        placeholder="All Statuses"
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
      <DataTable :value="payments" :loading="isLoading" striped-rows data-key="id" responsive-layout="scroll">
        <template #empty>
          <EmptyState title="No payments found" description="No payments match your filters." />
        </template>

        <Column field="createdAt" header="Date & Time" sortable style="width: 160px">
          <template #body="{ data }">{{ formatDateTime(data.createdAt) }}</template>
        </Column>

        <Column field="orderNumber" header="Order No">
          <template #body="{ data }">
            <span class="order-link">{{ data.orderNumber ?? '—' }}</span>
          </template>
        </Column>

        <Column field="paymentMethod" header="Method" style="width: 110px">
          <template #body="{ data }">
            <Tag :value="methodLabel(data.paymentMethod)" :severity="methodSeverity(data.paymentMethod)" />
          </template>
        </Column>

        <Column field="amount" header="Amount" sortable style="width: 130px">
          <template #body="{ data }">
            <span class="amount">{{ formatRp(data.amount) }}</span>
          </template>
        </Column>

        <Column field="receivedAmount" header="Received" style="width: 120px">
          <template #body="{ data }">
            {{ data.receivedAmount != null ? formatRp(data.receivedAmount) : '—' }}
          </template>
        </Column>

        <Column field="changeAmount" header="Change" style="width: 110px">
          <template #body="{ data }">
            {{ data.changeAmount != null ? formatRp(data.changeAmount) : '—' }}
          </template>
        </Column>

        <Column field="cashierName" header="Cashier" />

        <Column field="paymentStatus" header="Status" style="width: 110px">
          <template #body="{ data }">
            <StatusBadge :value="data.paymentStatus" :dot="true">
              {{ paymentStatusLabel(data.paymentStatus) }}
            </StatusBadge>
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
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import Paginator from 'primevue/paginator'
import DatePicker from 'primevue/datepicker'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { PaymentService } from '~/application/services/PaymentService'
import type { Payment } from '~/domain/entities/Order'
import { DomainError } from '~/domain/errors/DomainErrors'
import { useToast } from 'primevue/usetoast'

defineOptions({ name: 'PaymentsPage' })
definePageMeta({ middleware: 'auth' })

const toast = useToast()

const payments  = ref<Payment[]>([])
const isLoading = ref(false)
const total     = ref(0)
const page      = ref(1)
const limit     = ref(20)

const searchQuery  = ref('')
const filterMethod = ref<string | null>(null)
const filterStatus = ref<string | null>(null)
const dateFrom     = ref<Date | null>(null)
const dateTo       = ref<Date | null>(null)

const methodOptions = [
  { label: 'All Methods', value: null },
  { label: 'Cash',        value: 'cash' },
  { label: 'QRIS',        value: 'qris' },
]

const statusOptions = [
  { label: 'All Statuses', value: null },
  { label: 'Paid',         value: 'paid' },
  { label: 'Unpaid',       value: 'unpaid' },
]

// Summary computed from loaded page (approximate — full aggregate needs separate query)
const totalCash = computed(() => payments.value.filter(p => p.paymentMethod === 'cash' && p.paymentStatus === 'paid').reduce((s, p) => s + p.amount, 0))
const totalQris = computed(() => payments.value.filter(p => p.paymentMethod === 'qris' && p.paymentStatus === 'paid').reduce((s, p) => s + p.amount, 0))

function svc(): PaymentService { return getServiceSync<PaymentService>(TOKENS.PaymentService) }

let searchTimer: ReturnType<typeof setTimeout>
function onSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadData(), 400)
}

async function loadData() {
  page.value  = 1
  isLoading.value = true
  try {
    const result = await svc().getPaginated({
      page: page.value,
      limit: limit.value,
      paymentMethod: filterMethod.value || undefined,
      paymentStatus: filterStatus.value || undefined,
      dateFrom: dateFrom.value ? dateFrom.value.toISOString().split('T')[0] : undefined,
      dateTo:   dateTo.value   ? `${dateTo.value.toISOString().split('T')[0]}T23:59:59` : undefined,
      search:   searchQuery.value || undefined,
    })
    payments.value = result.data
    total.value    = result.total
  } catch (err) {
    const msg = err instanceof DomainError ? err.message : 'Failed to load payments'
    toast.add({ severity: 'error', summary: 'Error', detail: msg, life: 5000 })
  } finally {
    isLoading.value = false
  }
}

function onPageChange(e: { page: number }) {
  page.value = e.page + 1
  loadData()
}

// Helpers
function formatRp(n: number) { return `Rp ${n.toLocaleString('id-ID')}` }

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function methodLabel(m: string) {
  const map: Record<string, string> = { cash: 'Cash', qris: 'QRIS', edc_debit: 'Debit', edc_credit: 'Credit', transfer: 'Transfer' }
  return map[m] ?? m
}

function methodSeverity(m: string) {
  if (m === 'cash') return 'success'
  if (m === 'qris') return 'info'
  return 'secondary'
}

function paymentStatusLabel(s: string) {
  const map: Record<string, string> = { paid: 'Paid', unpaid: 'Unpaid', partial: 'Partial', refunded: 'Refunded', voided: 'Voided' }
  return map[s] ?? s
}

onMounted(() => loadData())
</script>

<style lang="scss" scoped>
.summary-cards {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: $space-4;
  margin-bottom: $space-6;

  @media (max-width: 640px) { grid-template-columns: 1fr; }
}

.summary-card {
  @include card;
  @include flex-start;
  gap: $space-4;

  &__icon {
    font-size: 2rem;
    width: 52px;
    height: 52px;
    border-radius: $radius-lg;
    @include flex-center;
    flex-shrink: 0;

    &--cash  { background: rgb(34 197 94 / 12%); color: #15803d; }
    &--qris  { background: rgb(79 110 247 / 12%); color: $color-primary-dark; }
    &--total { background: rgb(124 92 216 / 12%); color: #7c5cd8; }
  }

  &__label { font-size: $text-xs; color: $color-text-muted; margin-bottom: $space-1; }
  &__value { font-size: $text-xl; font-weight: $font-bold; color: $color-text; }
}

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

.card-surface { @include card; overflow: hidden; }

.order-link { color: $color-primary; font-weight: $font-semibold; }
.amount { font-weight: $font-semibold; }
</style>
