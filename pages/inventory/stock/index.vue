<template>
  <div>
    <PageHeader title="Stock Management" subtitle="Record and track stock movements">
      <template #actions>
        <Button label="Record Movement" icon="pi pi-plus" @click="openCreate" />
      </template>
    </PageHeader>

    <!-- Filters -->
    <div class="filters-bar">
      <IconField class="filters-bar__search">
        <InputIcon class="pi pi-search" />
        <InputText v-model="searchQuery" placeholder="Search product, reference..." @input="onSearch" />
      </IconField>

      <Select
        v-model="filterType"
        :options="typeOptions"
        option-label="label"
        option-value="value"
        placeholder="All Types"
        class="filters-bar__select"
        @change="loadData"
      />

      <Select
        v-model="filterStore"
        :options="storeOptions"
        option-label="label"
        option-value="value"
        placeholder="All Stores"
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
      <DataTable :value="movements" :loading="isLoading" striped-rows data-key="id" responsive-layout="scroll">
        <template #empty>
          <EmptyState title="No movements found" description="No stock movements match your filters." />
        </template>

        <Column field="createdAt" header="Date & Time" sortable style="width: 160px">
          <template #body="{ data }">
            {{ formatDateTime(data.createdAt) }}
          </template>
        </Column>

        <Column field="productName" header="Product" sortable />

        <Column field="movementType" header="Type" style="width: 130px">
          <template #body="{ data }">
            <Tag :value="movementLabel(data.movementType)" :severity="movementSeverity(data.movementType)" />
          </template>
        </Column>

        <Column field="quantity" header="Quantity" style="width: 90px">
          <template #body="{ data }">
            <span :class="data.quantity >= 0 ? 'qty-pos' : 'qty-neg'">
              {{ data.quantity >= 0 ? '+' : '' }}{{ data.quantity }}
            </span>
          </template>
        </Column>

        <Column field="previousStock" header="Before" style="width: 80px" />
        <Column field="currentStock"  header="After"  style="width: 80px" />

        <Column field="referenceNumber" header="Reference" />

        <Column field="notes" header="Notes">
          <template #body="{ data }">
            <span class="notes-cell">{{ data.notes ?? '—' }}</span>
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

    <!-- Record Movement Dialog -->
    <Dialog
      v-model:visible="showForm"
      header="Record Stock Movement"
      :style="{ width: '480px' }"
      modal
      @hide="resetForm"
    >
      <form class="dialog-form" @submit.prevent="submitForm">
        <div class="form-field">
          <label for="sm-store">Store <span class="required">*</span></label>
          <Select
            id="sm-store"
            v-model="form.storeId"
            :options="storeOptions.filter(s => s.value)"
            option-label="label"
            option-value="value"
            placeholder="Select store"
            :invalid="!!formErrors.storeId"
          />
          <small v-if="formErrors.storeId" class="form-error">{{ formErrors.storeId }}</small>
        </div>

        <div class="form-field">
          <label for="sm-product">Product <span class="required">*</span></label>
          <Select
            id="sm-product"
            v-model="form.productId"
            :options="productOptions"
            option-label="label"
            option-value="value"
            placeholder="Select product"
            filter
            :invalid="!!formErrors.productId"
          />
          <small v-if="formErrors.productId" class="form-error">{{ formErrors.productId }}</small>
        </div>

        <div class="form-field">
          <label for="sm-type">Movement Type <span class="required">*</span></label>
          <Select
            id="sm-type"
            v-model="form.movementType"
            :options="manualTypeOptions"
            option-label="label"
            option-value="value"
            placeholder="Select type"
            :invalid="!!formErrors.movementType"
          />
          <small v-if="formErrors.movementType" class="form-error">{{ formErrors.movementType }}</small>
        </div>

        <div class="form-field">
          <label for="sm-qty">Quantity <span class="required">*</span></label>
          <div class="qty-hint">
            <InputNumber
              id="sm-qty"
              v-model="form.quantity"
              :min="form.movementType === 'adjustment' ? undefined : 1"
              :invalid="!!formErrors.quantity"
            />
            <span v-if="form.movementType === 'adjustment'" class="qty-hint__text">
              Use negative value to decrease stock
            </span>
          </div>
          <small v-if="formErrors.quantity" class="form-error">{{ formErrors.quantity }}</small>
        </div>

        <div class="form-field">
          <label for="sm-ref">Reference Number</label>
          <InputText id="sm-ref" v-model="form.referenceNumber" placeholder="PO-001, INV-002..." />
        </div>

        <div class="form-field">
          <label for="sm-notes">Notes</label>
          <Textarea id="sm-notes" v-model="form.notes" rows="2" auto-resize />
        </div>
      </form>

      <template #footer>
        <Button label="Cancel" text @click="showForm = false" />
        <Button label="Record Movement" :loading="isSaving" @click="submitForm" />
      </template>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import InputNumber from 'primevue/inputnumber'
import Textarea from 'primevue/textarea'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import Paginator from 'primevue/paginator'
import DatePicker from 'primevue/datepicker'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import { useInventory } from '~/composables/useInventory'
import { useStores } from '~/composables/useStores'
import { useProducts } from '~/composables/useProducts'
import { ValidationError } from '~/domain/errors/DomainErrors'

defineOptions({ name: 'StockPage' })
definePageMeta({ middleware: 'auth' })

const {
  movements, isLoading, total, page, limit,
  loadMovements, recordMovement,
} = useInventory()

const { getAll: getAllStores } = useStores()
const { getAll: getAllProducts } = useProducts()

// --- Filter state ---
const searchQuery = ref('')
const filterType  = ref<string | null>(null)
const filterStore = ref<string | null>(null)
const dateFrom    = ref<Date | null>(null)
const dateTo      = ref<Date | null>(null)

const allStores   = ref<{ label: string; value: string }[]>([])
const allProducts = ref<{ label: string; value: string }[]>([])

const storeOptions = computed(() => [
  { label: 'All Stores', value: null },
  ...allStores.value,
])

const productOptions = computed(() => allProducts.value)

const typeOptions = [
  { label: 'All Types',  value: null },
  { label: 'Opening',    value: 'opening' },
  { label: 'Stock In',   value: 'in' },
  { label: 'Stock Out',  value: 'out' },
  { label: 'Adjustment', value: 'adjustment' },
  { label: 'Return',     value: 'return' },
]

const manualTypeOptions = [
  { label: 'Opening Stock', value: 'opening' },
  { label: 'Stock In',      value: 'in' },
  { label: 'Stock Out',     value: 'out' },
  { label: 'Adjustment',    value: 'adjustment' },
  { label: 'Return',        value: 'return' },
]

let searchTimer: ReturnType<typeof setTimeout>
function onSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadData(), 400)
}

async function loadData() {
  page.value = 1
  await loadMovements({
    search:       searchQuery.value || undefined,
    movementType: filterType.value  || undefined,
    storeId:      filterStore.value || undefined,
    dateFrom:     dateFrom.value ? dateFrom.value.toISOString().split('T')[0] : undefined,
    dateTo:       dateTo.value   ? `${dateTo.value.toISOString().split('T')[0]}T23:59:59` : undefined,
  })
}

function onPageChange(e: { page: number }) {
  page.value = e.page + 1
  loadData()
}

// --- Form ---
const showForm = ref(false)
const isSaving = ref(false)
const form = reactive({
  storeId: '', productId: '', movementType: 'in' as string,
  quantity: 1, referenceNumber: '', notes: '',
})
const formErrors = reactive<Record<string, string>>({})

function openCreate() {
  Object.assign(form, { storeId: '', productId: '', movementType: 'in', quantity: 1, referenceNumber: '', notes: '' })
  clearErrors()
  showForm.value = true
}

function resetForm() { clearErrors() }
function clearErrors() { Object.keys(formErrors).forEach(k => { formErrors[k] = '' }) }

async function submitForm() {
  clearErrors()

  const errors: Record<string, string> = {}
  if (!form.storeId)      errors.storeId      = 'Store is required'
  if (!form.productId)    errors.productId    = 'Product is required'
  if (!form.movementType) errors.movementType = 'Movement type is required'
  if (form.quantity === 0) errors.quantity    = 'Quantity cannot be zero'
  if (Object.keys(errors).length > 0) { Object.assign(formErrors, errors); return }

  isSaving.value = true
  try {
    const result = await recordMovement({
      storeId:         form.storeId,
      productId:       form.productId,
      movementType:    form.movementType as 'opening' | 'in' | 'out' | 'adjustment' | 'return',
      quantity:        form.quantity,
      referenceNumber: form.referenceNumber || undefined,
      notes:           form.notes || undefined,
    })
    if (result) {
      showForm.value = false
      await loadData()
      // Refresh product list (stock changed)
      await refreshProducts()
    }
  } catch (err) {
    if (err instanceof ValidationError) Object.assign(formErrors, err.errors)
  } finally {
    isSaving.value = false
  }
}

async function refreshProducts() {
  const prods = await getAllProducts(false)
  allProducts.value = prods.map(p => ({
    label: `${p.code} — ${p.name} (stock: ${p.stock})`,
    value: p.id,
  }))
}

// --- Helpers ---
function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

function movementLabel(type: string): string {
  const map: Record<string, string> = {
    opening: 'Opening', in: 'Stock In', out: 'Stock Out',
    adjustment: 'Adjustment', sales_deduction: 'Sale', return: 'Return',
  }
  return map[type] ?? type
}

function movementSeverity(type: string): string {
  if (['in', 'opening', 'return'].includes(type)) return 'success'
  if (['out', 'sales_deduction'].includes(type))  return 'danger'
  return 'warn'
}

onMounted(async () => {
  const stores = await getAllStores(false)
  allStores.value = stores.map(s => ({ label: `${s.code} — ${s.name}`, value: s.id }))
  await refreshProducts()
  await loadData()
})
</script>

<style lang="scss" scoped>
.filters-bar {
  @include flex-start;
  gap: $space-3;
  flex-wrap: wrap;
  margin-bottom: $space-4;

  &__search { flex: 1; min-width: 200px; }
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

.qty-pos { color: #15803d; font-weight: $font-semibold; }
.qty-neg { color: $color-danger; font-weight: $font-semibold; }

.notes-cell {
  font-size: $text-xs;
  color: $color-text-muted;
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: block;
}

.dialog-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: $space-2;

  label { font-size: $text-sm; font-weight: $font-medium; color: $color-text; }
  .required { color: $color-danger; }
  .form-error { color: $color-danger; font-size: $text-xs; }

  :deep(.p-inputtext),
  :deep(.p-textarea),
  :deep(.p-select),
  :deep(.p-inputnumber) { width: 100%; }
  :deep(.p-inputnumber-input) { width: 100%; }
}

.qty-hint {
  display: flex;
  flex-direction: column;
  gap: $space-1;

  &__text { font-size: $text-xs; color: $color-text-muted; }
}
</style>
