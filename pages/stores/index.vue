<template>
  <div>
    <PageHeader title="Stores" subtitle="Manage outlet locations">
      <template #actions>
        <Button label="Add Store" icon="pi pi-plus" @click="openCreate" />
      </template>
    </PageHeader>

    <!-- Filters -->
    <div class="filters-bar">
      <IconField class="filters-bar__search">
        <InputIcon class="pi pi-search" />
        <InputText v-model="searchQuery" placeholder="Search stores..." @input="onSearch" />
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
    </div>

    <!-- Table -->
    <div class="card-surface">
      <DataTable :value="stores" :loading="isLoading" striped-rows data-key="id" responsive-layout="scroll">
        <template #empty>
          <EmptyState title="No stores found" description="Create your first store to get started." />
        </template>

        <Column field="code" header="Code" style="width: 100px">
          <template #body="{ data }">
            <Tag :value="data.code" severity="secondary" />
          </template>
        </Column>

        <Column field="name" header="Store Name" sortable />
        <Column field="address" header="Address" />
        <Column field="phone" header="Phone" />

        <Column field="status" header="Status">
          <template #body="{ data }">
            <StatusBadge :value="data.status" :dot="true">
              {{ data.status === 'active' ? 'Active' : 'Inactive' }}
            </StatusBadge>
          </template>
        </Column>

        <Column header="Actions" style="width: 120px">
          <template #body="{ data }">
            <div class="row-actions">
              <Button icon="pi pi-pencil" text size="small" aria-label="Edit" @click="openEdit(data)" />
              <Button
                :icon="data.status === 'active' ? 'pi pi-ban' : 'pi pi-check-circle'"
                text
                size="small"
                :severity="data.status === 'active' ? 'danger' : 'success'"
                :aria-label="data.status === 'active' ? 'Deactivate' : 'Activate'"
                @click="toggleStatus(data)"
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
      :header="editingStore ? 'Edit Store' : 'Add Store'"
      :style="{ width: '480px' }"
      modal
      @hide="resetForm"
    >
      <form class="dialog-form" @submit.prevent="submitForm">
        <div class="form-row">
          <div class="form-field">
            <label for="s-code">Code <span class="required">*</span></label>
            <InputText id="s-code" v-model="form.code" :disabled="!!editingStore" :invalid="!!formErrors.code" style="text-transform:uppercase" />
            <small v-if="formErrors.code" class="form-error">{{ formErrors.code }}</small>
          </div>
          <div class="form-field form-field--grow">
            <label for="s-name">Store Name <span class="required">*</span></label>
            <InputText id="s-name" v-model="form.name" :invalid="!!formErrors.name" />
            <small v-if="formErrors.name" class="form-error">{{ formErrors.name }}</small>
          </div>
        </div>

        <div class="form-field">
          <label for="s-address">Address</label>
          <Textarea id="s-address" v-model="form.address" rows="2" auto-resize />
        </div>

        <div class="form-row">
          <div class="form-field form-field--grow">
            <label for="s-phone">Phone</label>
            <InputText id="s-phone" v-model="form.phone" />
          </div>
          <div class="form-field form-field--grow">
            <label for="s-email">Email</label>
            <InputText id="s-email" v-model="form.email" type="email" :invalid="!!formErrors.email" />
            <small v-if="formErrors.email" class="form-error">{{ formErrors.email }}</small>
          </div>
        </div>
      </form>

      <template #footer>
        <Button label="Cancel" text @click="showForm = false" />
        <Button :label="editingStore ? 'Update' : 'Create'" :loading="isSaving" @click="submitForm" />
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
import Textarea from 'primevue/textarea'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import Paginator from 'primevue/paginator'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import { useStores } from '~/composables/useStores'
import type { Store } from '~/domain/entities/Inventory'
import { ValidationError } from '~/domain/errors/DomainErrors'

defineOptions({ name: 'StoresPage' })
definePageMeta({ middleware: 'auth' })

const { stores, isLoading, total, page, limit, load, create, update, setStatus } = useStores()

const searchQuery  = ref('')
const filterStatus = ref<string | null>(null)

const statusOptions = [
  { label: 'All Statuses', value: null },
  { label: 'Active',       value: 'active' },
  { label: 'Inactive',     value: 'inactive' },
]

let searchTimer: ReturnType<typeof setTimeout>
function onSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadData(), 400)
}

async function loadData() {
  page.value = 1
  await load({ search: searchQuery.value || undefined, status: filterStatus.value || undefined })
}

function onPageChange(e: { page: number }) {
  page.value = e.page + 1
  loadData()
}

// --- Form ---
const showForm    = ref(false)
const isSaving    = ref(false)
const editingStore = ref<Store | null>(null)
const form = reactive({ code: '', name: '', address: '', phone: '', email: '' })
const formErrors = reactive<Record<string, string>>({})

function openCreate() {
  editingStore.value = null
  Object.assign(form, { code: '', name: '', address: '', phone: '', email: '' })
  clearErrors()
  showForm.value = true
}

function openEdit(store: Store) {
  editingStore.value = store
  Object.assign(form, { code: store.code, name: store.name, address: store.address, phone: store.phone, email: store.email })
  clearErrors()
  showForm.value = true
}

function resetForm() { editingStore.value = null }
function clearErrors() { Object.keys(formErrors).forEach(k => delete formErrors[k]) }

async function submitForm() {
  clearErrors()
  isSaving.value = true
  try {
    if (editingStore.value) {
      const result = await update({ id: editingStore.value.id, name: form.name, address: form.address, phone: form.phone, email: form.email })
      if (result) { showForm.value = false; await loadData() }
    } else {
      const result = await create({ code: form.code, name: form.name, address: form.address, phone: form.phone, email: form.email })
      if (result) { showForm.value = false; await loadData() }
    }
  } catch (err) {
    if (err instanceof ValidationError) Object.assign(formErrors, err.errors)
  } finally {
    isSaving.value = false
  }
}

async function toggleStatus(store: Store) {
  const newStatus = store.status === 'active' ? 'inactive' : 'active'
  const ok = await setStatus(store.id, newStatus)
  if (ok) await loadData()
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
  &__select { min-width: 160px; }
}

.card-surface {
  @include card;
  overflow: hidden;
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
  :deep(.p-textarea) { width: 100%; }
}
</style>
