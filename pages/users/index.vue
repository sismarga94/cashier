<template>
  <div>
    <PageHeader title="Users" subtitle="Manage user accounts and access">
      <template #actions>
        <Button
          label="Add User"
          icon="pi pi-plus"
          @click="openCreate"
        />
      </template>
    </PageHeader>

    <!-- Filters -->
    <div class="filters-bar">
      <IconField class="filters-bar__search">
        <InputIcon class="pi pi-search" />
        <InputText
          v-model="searchQuery"
          placeholder="Search users..."
          @input="onSearch"
        />
      </IconField>

      <Select
        v-model="filterRole"
        :options="roleOptions"
        option-label="label"
        option-value="value"
        placeholder="All Roles"
        class="filters-bar__select"
        @change="loadUsers"
      />

      <Select
        v-model="filterStatus"
        :options="statusOptions"
        option-label="label"
        option-value="value"
        placeholder="All Statuses"
        class="filters-bar__select"
        @change="loadUsers"
      />
    </div>

    <!-- Table -->
    <div class="card-surface">
      <DataTable
        :value="users"
        :loading="isLoading"
        striped-rows
        responsive-layout="scroll"
        data-key="id"
      >
        <template #empty>
          <EmptyState title="No users found" description="Try adjusting your search or filters." />
        </template>

        <Column field="fullname" header="Name" sortable>
          <template #body="{ data }">
            <div class="user-cell">
              <div class="user-cell__avatar" aria-hidden="true">{{ data.fullname.charAt(0) }}</div>
              <div>
                <p class="user-cell__name">{{ data.fullname }}</p>
                <p class="user-cell__username">@{{ data.username }}</p>
              </div>
            </div>
          </template>
        </Column>

        <Column field="email" header="Email" />

        <Column field="roleName" header="Role">
          <template #body="{ data }">
            <Tag :value="data.roleName" severity="secondary" />
          </template>
        </Column>

        <Column field="status" header="Status">
          <template #body="{ data }">
            <StatusBadge :value="data.status" :dot="true">
              {{ data.status === 'active' ? 'Active' : 'Inactive' }}
            </StatusBadge>
          </template>
        </Column>

        <Column field="createdAt" header="Created" sortable>
          <template #body="{ data }">
            {{ formatDate(data.createdAt) }}
          </template>
        </Column>

        <Column header="Actions" style="width: 140px">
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
              <Button icon="pi pi-key" text size="small" aria-label="Reset Password" @click="openResetPassword(data)" />
            </div>
          </template>
        </Column>
      </DataTable>

      <!-- Pagination -->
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
      :header="editingUser ? 'Edit User' : 'Add User'"
      :style="{ width: '480px' }"
      modal
      @hide="resetForm"
    >
      <form class="dialog-form" @submit.prevent="submitForm">
        <div class="form-field">
          <label for="fullname">Full Name <span class="required">*</span></label>
          <InputText id="fullname" v-model="form.fullname" :invalid="!!formErrors.fullname" />
          <small v-if="formErrors.fullname" class="form-error">{{ formErrors.fullname }}</small>
        </div>

        <div class="form-field">
          <label for="username">Username <span class="required">*</span></label>
          <InputText
            id="username"
            v-model="form.username"
            :disabled="!!editingUser"
            :invalid="!!formErrors.username"
          />
          <small v-if="formErrors.username" class="form-error">{{ formErrors.username }}</small>
        </div>

        <div class="form-field">
          <label for="email">Email</label>
          <InputText id="email" v-model="form.email" type="email" :invalid="!!formErrors.email" />
          <small v-if="formErrors.email" class="form-error">{{ formErrors.email }}</small>
        </div>

        <div class="form-field">
          <label for="role">Role <span class="required">*</span></label>
          <Select
            id="role"
            v-model="form.roleId"
            :options="roleOptions.filter(r => r.value)"
            option-label="label"
            option-value="value"
            placeholder="Select role"
            :invalid="!!formErrors.roleId"
          />
          <small v-if="formErrors.roleId" class="form-error">{{ formErrors.roleId }}</small>
        </div>

        <div v-if="!editingUser" class="form-field">
          <label for="password">Password <span class="required">*</span></label>
          <Password
            id="password"
            v-model="form.password"
            toggle-mask
            :feedback="true"
            :invalid="!!formErrors.password"
            input-id="password-input"
          />
          <small v-if="formErrors.password" class="form-error">{{ formErrors.password }}</small>
        </div>
      </form>

      <template #footer>
        <Button label="Cancel" text @click="showForm = false" />
        <Button :label="editingUser ? 'Update' : 'Create'" :loading="isSaving" @click="submitForm" />
      </template>
    </Dialog>

    <!-- Reset Password Dialog -->
    <Dialog
      v-model:visible="showResetPwd"
      header="Reset Password"
      :style="{ width: '400px' }"
      modal
    >
      <div class="dialog-form">
        <p class="dialog-form__info">
          Reset password for <strong>{{ resetTarget?.username }}</strong>
        </p>
        <div class="form-field">
          <label for="new-pwd">New Password <span class="required">*</span></label>
          <Password
            id="new-pwd"
            v-model="newPassword"
            toggle-mask
            :feedback="true"
            input-id="new-pwd-input"
          />
        </div>
      </div>
      <template #footer>
        <Button label="Cancel" text @click="showResetPwd = false" />
        <Button label="Reset Password" severity="warning" :loading="isSaving" @click="submitResetPassword" />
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
import Password from 'primevue/password'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import Paginator from 'primevue/paginator'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import { useUsers } from '~/composables/useUsers'
import { useRoles } from '~/composables/useRoles'
import type { User } from '~/domain/entities/User'
import { ValidationError } from '~/domain/errors/DomainErrors'

defineOptions({ name: 'UsersPage' })
definePageMeta({ middleware: 'auth' })

const { users, isLoading, total, page, limit, load, create, update, setStatus, resetPassword } = useUsers()
const { roles, load: loadRoles } = useRoles()

// --- Filters ---
const searchQuery = ref('')
const filterRole   = ref<string | null>(null)
const filterStatus = ref<string | null>(null)

const roleOptions = computed(() => [
  { label: 'All Roles', value: null },
  ...roles.value.map(r => ({ label: r.name, value: r.id })),
])

const statusOptions = [
  { label: 'All Statuses', value: null },
  { label: 'Active',       value: 'active' },
  { label: 'Inactive',     value: 'inactive' },
]

let searchTimer: ReturnType<typeof setTimeout>
function onSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadUsers(), 400)
}

async function loadUsers() {
  page.value = 1
  await load({ search: searchQuery.value || undefined, roleId: filterRole.value || undefined, status: filterStatus.value || undefined })
}

function onPageChange(e: { page: number }) {
  page.value = e.page + 1
  loadUsers()
}

// --- Form ---
const showForm   = ref(false)
const isSaving   = ref(false)
const editingUser = ref<User | null>(null)
const form = reactive({ fullname: '', username: '', email: '', roleId: '', password: '' })
const formErrors = reactive<Record<string, string>>({})

function openCreate() {
  editingUser.value = null
  Object.assign(form, { fullname: '', username: '', email: '', roleId: '', password: '' })
  Object.keys(formErrors).forEach(k => { formErrors[k] = '' })
  showForm.value = true
}

function openEdit(user: User) {
  editingUser.value = user
  Object.assign(form, { fullname: user.fullname, username: user.username, email: user.email, roleId: user.roleId, password: '' })
  Object.keys(formErrors).forEach(k => { formErrors[k] = '' })
  showForm.value = true
}

function resetForm() {
  editingUser.value = null
}

async function submitForm() {
  Object.keys(formErrors).forEach(k => { formErrors[k] = '' })
  isSaving.value = true
  try {
    if (editingUser.value) {
      const updated = await update({ id: editingUser.value.id, fullname: form.fullname, email: form.email, roleId: form.roleId })
      if (updated) { showForm.value = false; await loadUsers() }
    } else {
      const created = await create({ username: form.username, fullname: form.fullname, email: form.email, roleId: form.roleId, password: form.password })
      if (created) { showForm.value = false; await loadUsers() }
    }
  } catch (err) {
    if (err instanceof ValidationError) Object.assign(formErrors, err.errors)
  } finally {
    isSaving.value = false
  }
}

async function toggleStatus(user: User) {
  const newStatus = user.status === 'active' ? 'inactive' : 'active'
  const ok = await setStatus(user.id, newStatus)
  if (ok) await loadUsers()
}

// --- Reset Password ---
const showResetPwd = ref(false)
const resetTarget  = ref<User | null>(null)
const newPassword  = ref('')

function openResetPassword(user: User) {
  resetTarget.value = user
  newPassword.value = ''
  showResetPwd.value = true
}

async function submitResetPassword() {
  if (!resetTarget.value || !newPassword.value) return
  isSaving.value = true
  const ok = await resetPassword(resetTarget.value.id, newPassword.value)
  isSaving.value = false
  if (ok) showResetPwd.value = false
}

// --- Helpers ---
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

onMounted(async () => {
  await Promise.all([loadRoles(), loadUsers()])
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

.user-cell {
  @include flex-start;
  gap: $space-3;

  &__avatar {
    width: 36px;
    height: 36px;
    border-radius: $radius-full;
    background: $color-primary-light;
    color: $color-primary-dark;
    @include flex-center;
    font-weight: $font-bold;
    font-size: $text-sm;
    flex-shrink: 0;
  }

  &__name {
    font-weight: $font-medium;
    color: $color-text;
    font-size: $text-sm;
  }

  &__username {
    font-size: $text-xs;
    color: $color-text-muted;
  }
}

.row-actions {
  @include flex-start;
  gap: $space-1;
}

.dialog-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;

  &__info {
    color: $color-text-secondary;
    font-size: $text-sm;
  }
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: $space-2;

  label { font-size: $text-sm; font-weight: $font-medium; color: $color-text; }
  .required { color: $color-danger; }
  .form-error { color: $color-danger; font-size: $text-xs; }

  :deep(.p-inputtext),
  :deep(.p-select),
  :deep(.p-password-input) { width: 100%; }
  :deep(.p-password) { width: 100%; }
}
</style>
