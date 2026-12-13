<template>
  <div>
    <PageHeader title="Product Categories" subtitle="Organize products by category">
      <template #actions>
        <Button label="Add Category" icon="pi pi-plus" @click="openCreate" />
      </template>
    </PageHeader>

    <!-- Filters -->
    <div class="filters-bar">
      <IconField class="filters-bar__search">
        <InputIcon class="pi pi-search" />
        <InputText v-model="searchQuery" placeholder="Search categories..." @input="onSearch" />
      </IconField>
      <Select
        v-model="filterActive"
        :options="activeOptions"
        option-label="label"
        option-value="value"
        placeholder="All"
        class="filters-bar__select"
        @change="loadData"
      />
    </div>

    <!-- Table -->
    <div class="card-surface">
      <DataTable :value="categories" :loading="isLoading" striped-rows data-key="id">
        <template #empty>
          <EmptyState title="No categories found" description="Create your first product category." />
        </template>

        <Column header="Category" sortable field="name">
          <template #body="{ data }">
            <div class="cat-cell">
              <span class="cat-cell__swatch" :style="{ background: data.color }" aria-hidden="true" />
              <div>
                <p class="cat-cell__name">{{ data.name }}</p>
                <p class="cat-cell__desc">{{ data.description }}</p>
              </div>
            </div>
          </template>
        </Column>

        <Column field="icon" header="Icon" style="width: 100px">
          <template #body="{ data }">
            <i :class="data.icon" />
          </template>
        </Column>

        <Column field="sortOrder" header="Sort" style="width: 80px" sortable />

        <Column field="isActive" header="Status" style="width: 120px">
          <template #body="{ data }">
            <StatusBadge :value="data.isActive ? 'active' : 'inactive'" :dot="true">
              {{ data.isActive ? 'Active' : 'Inactive' }}
            </StatusBadge>
          </template>
        </Column>

        <Column header="Actions" style="width: 120px">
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
                icon="pi pi-trash"
                text size="small"
                severity="danger"
                aria-label="Delete"
                @click="confirmDelete(data)"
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
      :header="editingCat ? 'Edit Category' : 'Add Category'"
      :style="{ width: '480px' }"
      modal
      @hide="resetForm"
    >
      <form class="dialog-form" @submit.prevent="submitForm">
        <div class="form-field">
          <label for="cat-name">Name <span class="required">*</span></label>
          <InputText id="cat-name" v-model="form.name" :invalid="!!formErrors.name" />
          <small v-if="formErrors.name" class="form-error">{{ formErrors.name }}</small>
        </div>

        <div class="form-field">
          <label for="cat-desc">Description</label>
          <Textarea id="cat-desc" v-model="form.description" rows="2" auto-resize />
        </div>

        <div class="form-row">
          <div class="form-field form-field--half">
            <label for="cat-color">Color</label>
            <div class="color-picker-row">
              <InputText id="cat-color" v-model="form.color" :invalid="!!formErrors.color" maxlength="7" />
              <span class="color-preview" :style="{ background: form.color }" />
            </div>
            <small v-if="formErrors.color" class="form-error">{{ formErrors.color }}</small>
          </div>

          <div class="form-field form-field--half">
            <label for="cat-icon">Icon Class</label>
            <InputText id="cat-icon" v-model="form.icon" placeholder="pi pi-tag" />
          </div>
        </div>

        <div class="form-field form-field--half">
          <label for="cat-sort">Sort Order</label>
          <InputNumber id="cat-sort" v-model="form.sortOrder" :min="0" :max="999" />
        </div>
      </form>

      <template #footer>
        <Button label="Cancel" text @click="showForm = false" />
        <Button :label="editingCat ? 'Update' : 'Create'" :loading="isSaving" @click="submitForm" />
      </template>
    </Dialog>

    <!-- Confirm Delete Dialog -->
    <Dialog
      v-model:visible="showDeleteConfirm"
      header="Delete Category"
      :style="{ width: '380px' }"
      modal
    >
      <p class="confirm-msg">
        Are you sure you want to delete category <strong>{{ deleteTarget?.name }}</strong>?
        <br><small>This action cannot be undone.</small>
      </p>
      <template #footer>
        <Button label="Cancel" text @click="showDeleteConfirm = false" />
        <Button label="Delete" severity="danger" :loading="isSaving" @click="submitDelete" />
      </template>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import InputNumber from 'primevue/inputnumber'
import Textarea from 'primevue/textarea'
import Select from 'primevue/select'
import Paginator from 'primevue/paginator'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import { useInventory } from '~/composables/useInventory'
import type { ProductCategory } from '~/domain/entities/Inventory'
import { ValidationError } from '~/domain/errors/DomainErrors'

defineOptions({ name: 'CategoriesPage' })
definePageMeta({ middleware: 'auth' })

const {
  categories, isLoading, total, page, limit,
  loadCategories, createCategory, updateCategory, setCategoryActive, deleteCategory,
} = useInventory()

const searchQuery  = ref('')
const filterActive = ref<boolean | null>(null)

const activeOptions = [
  { label: 'All',      value: null },
  { label: 'Active',   value: true },
  { label: 'Inactive', value: false },
]

let searchTimer: ReturnType<typeof setTimeout>
function onSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadData(), 400)
}

async function loadData() {
  page.value = 1
  await loadCategories({
    search:   searchQuery.value || undefined,
    isActive: filterActive.value !== null ? filterActive.value : undefined,
  })
}

function onPageChange(e: { page: number }) {
  page.value = e.page + 1
  loadData()
}

// --- Form ---
const showForm  = ref(false)
const isSaving  = ref(false)
const editingCat = ref<ProductCategory | null>(null)
const form = reactive({ name: '', description: '', color: '#4f6ef7', icon: 'pi pi-tag', sortOrder: 0 })
const formErrors = reactive<Record<string, string>>({})

function openCreate() {
  editingCat.value = null
  Object.assign(form, { name: '', description: '', color: '#4f6ef7', icon: 'pi pi-tag', sortOrder: 0 })
  clearErrors()
  showForm.value = true
}

function openEdit(cat: ProductCategory) {
  editingCat.value = cat
  Object.assign(form, { name: cat.name, description: cat.description, color: cat.color, icon: cat.icon, sortOrder: cat.sortOrder })
  clearErrors()
  showForm.value = true
}

function resetForm() { editingCat.value = null }
function clearErrors() { Object.keys(formErrors).forEach(k => { formErrors[k] = '' }) }

async function submitForm() {
  clearErrors()
  isSaving.value = true
  try {
    if (editingCat.value) {
      const result = await updateCategory({
        id: editingCat.value.id,
        name: form.name, description: form.description,
        color: form.color, icon: form.icon, sortOrder: form.sortOrder,
      })
      if (result) { showForm.value = false; await loadData() }
    } else {
      const result = await createCategory({
        name: form.name, description: form.description,
        color: form.color, icon: form.icon, sortOrder: form.sortOrder,
      })
      if (result) { showForm.value = false; await loadData() }
    }
  } catch (err) {
    if (err instanceof ValidationError) Object.assign(formErrors, err.errors)
  } finally {
    isSaving.value = false
  }
}

async function toggleActive(cat: ProductCategory) {
  const ok = await setCategoryActive(cat.id, !cat.isActive)
  if (ok) await loadData()
}

// --- Delete ---
const showDeleteConfirm = ref(false)
const deleteTarget      = ref<ProductCategory | null>(null)

function confirmDelete(cat: ProductCategory) {
  deleteTarget.value = cat
  showDeleteConfirm.value = true
}

async function submitDelete() {
  if (!deleteTarget.value) return
  isSaving.value = true
  const ok = await deleteCategory(deleteTarget.value.id)
  isSaving.value = false
  if (ok) { showDeleteConfirm.value = false; await loadData() }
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
  &__select { min-width: 140px; }
}

.card-surface {
  @include card;
  overflow: hidden;
}

.cat-cell {
  @include flex-start;
  gap: $space-3;

  &__swatch {
    width: 28px;
    height: 28px;
    border-radius: $radius-md;
    flex-shrink: 0;
    border: 1px solid rgb(0 0 0 / 8%);
  }

  &__name { font-weight: $font-medium; font-size: $text-sm; color: $color-text; }
  &__desc { font-size: $text-xs; color: $color-text-muted; }
}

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
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: $space-2;

  &--half { flex: 1; }

  label { font-size: $text-sm; font-weight: $font-medium; color: $color-text; }
  .required { color: $color-danger; }
  .form-error { color: $color-danger; font-size: $text-xs; }

  :deep(.p-inputtext),
  :deep(.p-textarea),
  :deep(.p-inputnumber) { width: 100%; }
  :deep(.p-inputnumber-input) { width: 100%; }
}

.color-picker-row {
  @include flex-start;
  gap: $space-2;
}

.color-preview {
  width: 36px;
  height: 36px;
  border-radius: $radius-md;
  border: 1px solid $color-border;
  flex-shrink: 0;
}

.confirm-msg {
  font-size: $text-sm;
  color: $color-text;
  line-height: 1.6;

  small { color: $color-text-muted; }
}
</style>
