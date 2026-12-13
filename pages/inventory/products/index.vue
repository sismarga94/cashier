<template>
  <div>
    <PageHeader title="Products" subtitle="Manage your product catalog">
      <template #actions>
        <Button label="Add Product" icon="pi pi-plus" @click="openCreate" />
      </template>
    </PageHeader>

    <!-- Low stock alert banner -->
    <div v-if="lowStockCount > 0" class="alert-banner">
      <i class="pi pi-exclamation-triangle alert-banner__icon" aria-hidden="true" />
      <span>
        <strong>{{ lowStockCount }}</strong> product{{ lowStockCount > 1 ? 's are' : ' is' }} running low on stock.
      </span>
      <Button label="View Low Stock" text size="small" @click="filterLowStock" />
    </div>

    <!-- Filters -->
    <div class="filters-bar">
      <IconField class="filters-bar__search">
        <InputIcon class="pi pi-search" />
        <InputText v-model="searchQuery" placeholder="Search products..." @input="onSearch" />
      </IconField>

      <Select
        v-model="filterCategory"
        :options="categoryOptions"
        option-label="label"
        option-value="value"
        placeholder="All Categories"
        class="filters-bar__select"
        @change="loadData"
      />

      <Select
        v-model="filterActive"
        :options="activeOptions"
        option-label="label"
        option-value="value"
        placeholder="All Statuses"
        class="filters-bar__select"
        @change="loadData"
      />
    </div>

    <!-- Table -->
    <div class="card-surface">
      <DataTable :value="products" :loading="isLoading" striped-rows data-key="id" responsive-layout="scroll">
        <template #empty>
          <EmptyState title="No products found" description="Try adjusting your filters or add a new product." />
        </template>

        <Column field="code" header="Code" style="width: 100px">
          <template #body="{ data }">
            <Tag :value="data.code" severity="secondary" />
          </template>
        </Column>

        <Column field="name" header="Product" sortable>
          <template #body="{ data }">
            <p class="product-name">{{ data.name }}</p>
            <p class="product-unit">{{ data.unit }}</p>
          </template>
        </Column>

        <Column field="categoryName" header="Category">
          <template #body="{ data }">
            <Tag :value="data.categoryName ?? '-'" severity="info" />
          </template>
        </Column>

        <Column field="sellingPrice" header="Price" sortable>
          <template #body="{ data }">
            <span class="price">{{ formatCurrency(data.sellingPrice) }}</span>
          </template>
        </Column>

        <Column field="stock" header="Stock" sortable style="width: 100px">
          <template #body="{ data }">
            <span
              class="stock-qty"
              :class="{ 'stock-qty--low': data.stock <= data.minimumStock && data.minimumStock > 0 }"
            >
              {{ data.stock }}
            </span>
            <span v-if="data.minimumStock > 0" class="stock-min"> / min {{ data.minimumStock }}</span>
          </template>
        </Column>

        <Column field="isActive" header="Status" style="width: 110px">
          <template #body="{ data }">
            <StatusBadge :value="data.isActive ? 'active' : 'inactive'" :dot="true">
              {{ data.isActive ? 'Active' : 'Inactive' }}
            </StatusBadge>
          </template>
        </Column>

        <Column header="Actions" style="width: 140px">
          <template #body="{ data }">
            <div class="row-actions">
              <Button icon="pi pi-pencil" text size="small" aria-label="Edit" @click="openEdit(data)" />
              <Button
                :icon="data.isActive ? 'pi pi-ban' : 'pi pi-check-circle'"
                text size="small"
                :severity="data.isActive ? 'danger' : 'success'"
                :aria-label="data.isActive ? 'Deactivate' : 'Activate'"
                @click="toggleActive(data)"
              />
              <Button
                icon="pi pi-chart-bar"
                text size="small"
                severity="secondary"
                aria-label="Stock History"
                @click="openStockHistory(data)"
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

    <!-- Create / Edit Dialog -->
    <Dialog
      v-model:visible="showForm"
      :header="editingProduct ? 'Edit Product' : 'Add Product'"
      :style="{ width: '560px' }"
      modal
      @hide="resetForm"
    >
      <form class="dialog-form" @submit.prevent="submitForm">
        <div class="form-row">
          <div class="form-field" style="width: 120px">
            <label for="p-code">Code <span class="required">*</span></label>
            <InputText id="p-code" v-model="form.code" :disabled="!!editingProduct" :invalid="!!formErrors.code" style="text-transform:uppercase" />
            <small v-if="formErrors.code" class="form-error">{{ formErrors.code }}</small>
          </div>
          <div class="form-field form-field--grow">
            <label for="p-name">Product Name <span class="required">*</span></label>
            <InputText id="p-name" v-model="form.name" :invalid="!!formErrors.name" />
            <small v-if="formErrors.name" class="form-error">{{ formErrors.name }}</small>
          </div>
        </div>

        <div class="form-row">
          <div class="form-field form-field--grow">
            <label for="p-category">Category <span class="required">*</span></label>
            <Select
              id="p-category"
              v-model="form.categoryId"
              :options="categoryOptions.filter(c => c.value)"
              option-label="label"
              option-value="value"
              placeholder="Select category"
              :invalid="!!formErrors.category"
            />
            <small v-if="formErrors.category" class="form-error">{{ formErrors.category }}</small>
          </div>
          <div class="form-field" style="width: 100px">
            <label for="p-unit">Unit</label>
            <InputText id="p-unit" v-model="form.unit" />
          </div>
        </div>

        <div class="form-row">
          <div class="form-field form-field--grow">
            <label for="p-purchase">Purchase Price (Rp) <span class="required">*</span></label>
            <InputNumber
              id="p-purchase"
              v-model="form.purchasePrice"
              :min="0"
              :invalid="!!formErrors.purchasePrice"
              locale="id-ID"
            />
            <small v-if="formErrors.purchasePrice" class="form-error">{{ formErrors.purchasePrice }}</small>
          </div>
          <div class="form-field form-field--grow">
            <label for="p-selling">Selling Price (Rp) <span class="required">*</span></label>
            <InputNumber
              id="p-selling"
              v-model="form.sellingPrice"
              :min="0"
              :invalid="!!formErrors.sellingPrice"
              locale="id-ID"
            />
            <small v-if="formErrors.sellingPrice" class="form-error">{{ formErrors.sellingPrice }}</small>
          </div>
        </div>

        <div class="form-row">
          <div class="form-field form-field--grow">
            <label for="p-min-stock">Minimum Stock</label>
            <InputNumber id="p-min-stock" v-model="form.minimumStock" :min="0" />
          </div>
        </div>

        <div class="form-field">
          <label for="p-desc">Description</label>
          <Textarea id="p-desc" v-model="form.description" rows="2" auto-resize />
        </div>
      </form>

      <template #footer>
        <Button label="Cancel" text @click="showForm = false" />
        <Button :label="editingProduct ? 'Update' : 'Create'" :loading="isSaving" @click="submitForm" />
      </template>
    </Dialog>

    <!-- Stock History Dialog -->
    <Dialog
      v-model:visible="showHistory"
      :header="`Stock History — ${historyProduct?.name}`"
      :style="{ width: '640px' }"
      modal
    >
      <div v-if="historyLoading" class="history-loading">
        <i class="pi pi-spin pi-spinner" /> Loading...
      </div>
      <DataTable v-else :value="stockHistory" data-key="id" striped-rows>
        <template #empty>
          <EmptyState title="No movements" description="No stock movements recorded yet." />
        </template>
        <Column field="createdAt" header="Date" style="width: 160px">
          <template #body="{ data }">{{ formatDateTime(data.createdAt) }}</template>
        </Column>
        <Column field="movementType" header="Type" style="width: 120px">
          <template #body="{ data }">
            <Tag :value="movementLabel(data.movementType)" :severity="movementSeverity(data.movementType)" />
          </template>
        </Column>
        <Column field="quantity" header="Qty" style="width: 80px">
          <template #body="{ data }">
            <span :class="data.quantity >= 0 ? 'qty-pos' : 'qty-neg'">
              {{ data.quantity >= 0 ? '+' : '' }}{{ data.quantity }}
            </span>
          </template>
        </Column>
        <Column field="previousStock" header="Before" style="width: 80px" />
        <Column field="currentStock"  header="After"  style="width: 80px" />
        <Column field="notes" header="Notes" />
      </DataTable>
      <template #footer>
        <Button label="Close" @click="showHistory = false" />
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
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import { useProducts } from '~/composables/useProducts'
import { useInventory } from '~/composables/useInventory'
import type { Product, StockMovement } from '~/domain/entities/Inventory'
import { ValidationError } from '~/domain/errors/DomainErrors'

defineOptions({ name: 'ProductsPage' })
definePageMeta({ middleware: 'auth' })

const {
  products, categories, isLoading, total, page, limit,
  load, loadCategories, getLowStock, create, update, setActive,
} = useProducts()

const { getProductMovements } = useInventory()

// --- Low stock ---
const lowStockCount  = ref(0)
const filterActive   = ref<boolean | null>(null)
const filterCategory = ref<string | null>(null)
const searchQuery    = ref('')

const categoryOptions = computed(() => [
  { label: 'All Categories', value: null },
  ...categories.value.map(c => ({ label: c.name, value: c.id })),
])

const activeOptions = [
  { label: 'All',      value: null },
  { label: 'Active',   value: true },
  { label: 'Inactive', value: false },
]

async function filterLowStock() {
  filterActive.value   = true
  filterCategory.value = null
  searchQuery.value    = ''
  page.value           = 1
  const low = await getLowStock()
  // show low stock in table by filtering
  products.value = low
  total.value    = low.length
}

let searchTimer: ReturnType<typeof setTimeout>
function onSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadData(), 400)
}

async function loadData() {
  page.value = 1
  await load({
    search:     searchQuery.value || undefined,
    categoryId: filterCategory.value || undefined,
    isActive:   filterActive.value !== null ? filterActive.value : undefined,
  })
}

function onPageChange(e: { page: number }) {
  page.value = e.page + 1
  loadData()
}

// --- Form ---
const showForm      = ref(false)
const isSaving      = ref(false)
const editingProduct = ref<Product | null>(null)
const form = reactive({
  code: '', name: '', categoryId: '', description: '', unit: 'pcs',
  purchasePrice: 0, sellingPrice: 0, minimumStock: 0,
})
const formErrors = reactive<Record<string, string>>({})

function openCreate() {
  editingProduct.value = null
  Object.assign(form, { code: '', name: '', categoryId: '', description: '', unit: 'pcs', purchasePrice: 0, sellingPrice: 0, minimumStock: 0 })
  clearErrors()
  showForm.value = true
}

function openEdit(p: Product) {
  editingProduct.value = p
  Object.assign(form, {
    code: p.code, name: p.name, categoryId: p.categoryId,
    description: p.description, unit: p.unit,
    purchasePrice: p.purchasePrice, sellingPrice: p.sellingPrice, minimumStock: p.minimumStock,
  })
  clearErrors()
  showForm.value = true
}

function resetForm() { editingProduct.value = null }
function clearErrors() { Object.keys(formErrors).forEach(k => { formErrors[k] = '' }) }

async function submitForm() {
  clearErrors()
  isSaving.value = true
  try {
    if (editingProduct.value) {
      const result = await update({
        id: editingProduct.value.id,
        name: form.name, categoryId: form.categoryId, description: form.description,
        unit: form.unit, purchasePrice: form.purchasePrice, sellingPrice: form.sellingPrice,
        minimumStock: form.minimumStock,
      })
      if (result) { showForm.value = false; await loadData() }
    } else {
      const result = await create({
        code: form.code, name: form.name, categoryId: form.categoryId,
        description: form.description, unit: form.unit,
        purchasePrice: form.purchasePrice, sellingPrice: form.sellingPrice,
        minimumStock: form.minimumStock,
      })
      if (result) { showForm.value = false; await loadData() }
    }
  } catch (err) {
    if (err instanceof ValidationError) Object.assign(formErrors, err.errors)
  } finally {
    isSaving.value = false
  }
}

async function toggleActive(p: Product) {
  const ok = await setActive(p.id, !p.isActive)
  if (ok) await loadData()
}

// --- Stock History ---
const showHistory    = ref(false)
const historyLoading = ref(false)
const historyProduct = ref<Product | null>(null)
const stockHistory   = ref<StockMovement[]>([])

async function openStockHistory(p: Product) {
  historyProduct.value = p
  showHistory.value    = true
  historyLoading.value = true
  stockHistory.value   = await getProductMovements(p.id)
  historyLoading.value = false
}

// --- Helpers ---
function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount)
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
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
  await Promise.all([loadCategories(true), loadData()])
  const low = await getLowStock()
  lowStockCount.value = low.length
})
</script>

<style lang="scss" scoped>
.filters-bar {
  @include flex-start;
  gap: $space-3;
  flex-wrap: wrap;
  margin-bottom: $space-4;

  &__search { flex: 1; min-width: 220px; }
  &__select { min-width: 160px; }
}

.card-surface {
  @include card;
  overflow: hidden;
}

.alert-banner {
  @include flex-start;
  gap: $space-3;
  padding: $space-3 $space-4;
  background: rgb(245 158 11 / 10%);
  border: 1px solid rgb(245 158 11 / 30%);
  border-radius: $radius-lg;
  margin-bottom: $space-4;
  font-size: $text-sm;
  color: #b45309;

  &__icon { font-size: $text-base; }
}

.product-name { font-weight: $font-medium; font-size: $text-sm; color: $color-text; }
.product-unit { font-size: $text-xs; color: $color-text-muted; }

.price {
  font-weight: $font-semibold;
  font-size: $text-sm;
  color: $color-text;
}

.stock-qty {
  font-weight: $font-semibold;
  font-size: $text-sm;

  &--low { color: $color-danger; }
}

.stock-min { font-size: $text-xs; color: $color-text-muted; }

.row-actions {
  @include flex-start;
  gap: $space-1;
}

.dialog-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}

.form-row {
  display: flex;
  gap: $space-4;
  align-items: flex-start;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: $space-2;

  &--grow { flex: 1; }

  label { font-size: $text-sm; font-weight: $font-medium; color: $color-text; }
  .required { color: $color-danger; }
  .form-error { color: $color-danger; font-size: $text-xs; }

  :deep(.p-inputtext),
  :deep(.p-textarea),
  :deep(.p-select),
  :deep(.p-inputnumber) { width: 100%; }
  :deep(.p-inputnumber-input) { width: 100%; }
}

.history-loading {
  @include flex-center;
  gap: $space-2;
  padding: $space-6;
  color: $color-text-muted;
}

.qty-pos { color: #15803d; font-weight: $font-semibold; }
.qty-neg { color: $color-danger; font-weight: $font-semibold; }
</style>
