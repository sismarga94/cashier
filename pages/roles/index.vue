<template>
  <div>
    <PageHeader title="Roles" subtitle="Manage roles and their permissions">
      <template #actions>
        <Button label="Add Role" icon="pi pi-plus" @click="openCreate" />
      </template>
    </PageHeader>

    <div class="card-surface">
      <DataTable :value="roles" :loading="isLoading" striped-rows data-key="id">
        <template #empty>
          <EmptyState title="No roles found" />
        </template>

        <Column field="name" header="Role Name" sortable />
        <Column field="description" header="Description" />
        <Column field="createdAt" header="Created" sortable>
          <template #body="{ data }">{{ formatDate(data.createdAt) }}</template>
        </Column>
        <Column header="Actions" style="width: 120px">
          <template #body="{ data }">
            <div class="row-actions">
              <Button icon="pi pi-pencil" text size="small" aria-label="Edit" @click="openEdit(data)" />
              <Button icon="pi pi-trash" text size="small" severity="danger" aria-label="Delete" @click="confirmDelete(data)" />
            </div>
          </template>
        </Column>
      </DataTable>
    </div>

    <!-- Form Dialog -->
    <Dialog v-model:visible="showForm" :header="editing ? 'Edit Role' : 'Add Role'" :style="{ width: '420px' }" modal>
      <div class="dialog-form">
        <div class="form-field">
          <label for="role-name">Role Name <span class="required">*</span></label>
          <InputText id="role-name" v-model="form.name" :invalid="!!formError" />
          <small v-if="formError" class="form-error">{{ formError }}</small>
        </div>
        <div class="form-field">
          <label for="role-desc">Description</label>
          <Textarea id="role-desc" v-model="form.description" rows="3" auto-resize />
        </div>
      </div>
      <template #footer>
        <Button label="Cancel" text @click="showForm = false" />
        <Button :label="editing ? 'Update' : 'Create'" :loading="isSaving" @click="submit" />
      </template>
    </Dialog>

    <ConfirmDialog />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { useConfirm } from 'primevue/useconfirm'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import ConfirmDialog from 'primevue/confirmdialog'
import { useRoles } from '~/composables/useRoles'
import type { Role } from '~/domain/entities/User'

defineOptions({ name: 'RolesPage' })
definePageMeta({ middleware: 'auth' })

const confirm = useConfirm()
const { roles, isLoading, load, create, update, remove } = useRoles()

const showForm  = ref(false)
const isSaving  = ref(false)
const editing   = ref<Role | null>(null)
const form      = reactive({ name: '', description: '' })
const formError = ref('')

function openCreate() {
  editing.value = null
  Object.assign(form, { name: '', description: '' })
  formError.value = ''
  showForm.value = true
}

function openEdit(role: Role) {
  editing.value = role
  Object.assign(form, { name: role.name, description: role.description })
  formError.value = ''
  showForm.value = true
}

async function submit() {
  formError.value = ''
  if (!form.name.trim()) { formError.value = 'Role name is required'; return }
  isSaving.value = true
  try {
    if (editing.value) {
      const r = await update({ id: editing.value.id, name: form.name, description: form.description })
      if (r) { showForm.value = false; await load() }
    } else {
      const r = await create({ name: form.name, description: form.description })
      if (r) { showForm.value = false; await load() }
    }
  } finally { isSaving.value = false }
}

function confirmDelete(role: Role) {
  confirm.require({
    message: `Delete role "${role.name}"? This cannot be undone.`,
    header: 'Confirm Delete',
    icon: 'pi pi-exclamation-triangle',
    acceptSeverity: 'danger',
    accept: async () => {
      const ok = await remove(role.id)
      if (ok) await load()
    },
  })
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

onMounted(load)
</script>

<style lang="scss" scoped>
.card-surface { @include card; overflow: hidden; }
.row-actions { @include flex-start; gap: $space-1; }
.dialog-form { display: flex; flex-direction: column; gap: $space-4; }
.form-field {
  display: flex; flex-direction: column; gap: $space-2;
  label { font-size: $text-sm; font-weight: $font-medium; }
  .required { color: $color-danger; }
  .form-error { color: $color-danger; font-size: $text-xs; }
  :deep(.p-inputtext), :deep(.p-textarea) { width: 100%; }
}
</style>
