<template>
  <div class="page">
    <PageHeader
      title="Menu Configuration"
      subtitle="Manage application menus and navigation items"
      icon="pi pi-sitemap"
    >
      <template #actions>
        <Button
          label="Add Menu"
          icon="pi pi-plus"
          @click="openCreate"
        />
      </template>
    </PageHeader>

    <!-- Filter bar -->
    <div class="filter-bar">
      <span class="p-input-icon-left search-wrap">
        <i class="pi pi-search" />
        <InputText
          v-model="search"
          placeholder="Search by name or code…"
          class="search-input"
        />
      </span>
      <Select
        v-model="filterGroup"
        :options="groupOptions"
        option-label="label"
        option-value="value"
        placeholder="All groups"
        class="filter-select"
      />
      <Select
        v-model="filterEnabled"
        :options="enabledOptions"
        option-label="label"
        option-value="value"
        placeholder="All statuses"
        class="filter-select"
      />
    </div>

    <!-- Table -->
    <div class="table-card">
      <div v-if="loading" class="loading-row">
        <i class="pi pi-spin pi-spinner" /> Loading menus…
      </div>
      <div v-else-if="filtered.length === 0" class="empty-state">
        <EmptyState icon="pi pi-sitemap" title="No menus found" message="Try a different search or add a new menu." />
      </div>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th style="width:40px">#</th>
            <th>Code</th>
            <th>Name</th>
            <th>Group</th>
            <th>Route</th>
            <th>Sort</th>
            <th>Public</th>
            <th>Status</th>
            <th style="width:120px">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(menu, idx) in filtered" :key="menu.id">
            <td class="td-muted">{{ idx + 1 }}</td>
            <td>
              <span class="code-badge">{{ menu.code }}</span>
            </td>
            <td>
              <div class="menu-name">
                <i :class="menu.icon || 'pi pi-circle'" class="menu-icon" />
                {{ menu.name }}
              </div>
            </td>
            <td class="td-muted">{{ menu.group }}</td>
            <td class="td-route">{{ menu.route }}</td>
            <td class="td-muted">{{ menu.sortOrder }}</td>
            <td>
              <span :class="menu.isPublic ? 'pill pill--yes' : 'pill pill--no'">
                {{ menu.isPublic ? 'Yes' : 'No' }}
              </span>
            </td>
            <td>
              <span :class="menu.isEnabled ? 'pill pill--active' : 'pill pill--inactive'">
                {{ menu.isEnabled ? 'Enabled' : 'Disabled' }}
              </span>
            </td>
            <td>
              <div class="row-actions">
                <Button
                  icon="pi pi-pencil"
                  size="small"
                  severity="secondary"
                  text
                  title="Edit"
                  @click="openEdit(menu)"
                />
                <Button
                  :icon="menu.isEnabled ? 'pi pi-eye-slash' : 'pi pi-eye'"
                  size="small"
                  :severity="menu.isEnabled ? 'warn' : 'success'"
                  text
                  :title="menu.isEnabled ? 'Disable' : 'Enable'"
                  @click="toggleEnabled(menu)"
                />
                <Button
                  icon="pi pi-trash"
                  size="small"
                  severity="danger"
                  text
                  title="Delete"
                  @click="confirmDelete(menu)"
                />
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Add / Edit Dialog -->
    <Dialog
      v-model:visible="showDialog"
      :header="editingMenu ? 'Edit Menu' : 'Add Menu'"
      modal
      :style="{ width: '540px' }"
    >
      <div class="form-grid">
        <div class="form-field">
          <label class="form-label">Code <span class="req">*</span></label>
          <InputText v-model="form.code" class="form-ctrl" placeholder="DASHBOARD" :disabled="!!editingMenu" />
          <small v-if="errors.code" class="form-err">{{ errors.code }}</small>
        </div>
        <div class="form-field">
          <label class="form-label">Name <span class="req">*</span></label>
          <InputText v-model="form.name" class="form-ctrl" placeholder="Dashboard" />
          <small v-if="errors.name" class="form-err">{{ errors.name }}</small>
        </div>
        <div class="form-field form-field--full">
          <label class="form-label">Route <span class="req">*</span></label>
          <InputText v-model="form.route" class="form-ctrl" placeholder="/dashboard" />
          <small v-if="errors.route" class="form-err">{{ errors.route }}</small>
        </div>
        <div class="form-field">
          <label class="form-label">Icon</label>
          <InputText v-model="form.icon" class="form-ctrl" placeholder="pi pi-home" />
          <small class="form-hint">PrimeIcons class (e.g. pi pi-home)</small>
        </div>
        <div class="form-field">
          <label class="form-label">Group <span class="req">*</span></label>
          <InputText v-model="form.group" class="form-ctrl" placeholder="Main" list="group-datalist" />
          <datalist id="group-datalist">
            <option v-for="g in existingGroups" :key="g" :value="g" />
          </datalist>
          <small v-if="errors.group" class="form-err">{{ errors.group }}</small>
        </div>
        <div class="form-field">
          <label class="form-label">Sort Order</label>
          <InputNumber v-model="form.sortOrder" class="form-ctrl" :min="0" :max="9999" />
        </div>
        <div class="form-field form-field--full">
          <label class="form-label">Description</label>
          <Textarea v-model="form.description" class="form-ctrl" rows="2" />
        </div>
        <div class="form-field">
          <label class="form-label">Enabled</label>
          <div class="toggle-row">
            <ToggleSwitch v-model="form.isEnabled" />
            <span class="toggle-label">{{ form.isEnabled ? 'Yes' : 'No' }}</span>
          </div>
        </div>
        <div class="form-field">
          <label class="form-label">Public (no auth required)</label>
          <div class="toggle-row">
            <ToggleSwitch v-model="form.isPublic" />
            <span class="toggle-label">{{ form.isPublic ? 'Yes' : 'No' }}</span>
          </div>
        </div>
      </div>

      <template #footer>
        <Button label="Cancel" severity="secondary" @click="showDialog = false" />
        <Button :label="editingMenu ? 'Save Changes' : 'Create'" :loading="saving" @click="handleSubmit" />
      </template>
    </Dialog>

    <!-- Confirm Delete Dialog -->
    <ConfirmDialog />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import InputText from 'primevue/inputtext'
import InputNumber from 'primevue/inputnumber'
import Textarea from 'primevue/textarea'
import Select from 'primevue/select'
import ToggleSwitch from 'primevue/toggleswitch'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import ConfirmDialog from 'primevue/confirmdialog'
import { useToast } from 'primevue/usetoast'
import { useConfirm } from 'primevue/useconfirm'
import PageHeader from '~/components/common/PageHeader.vue'
import EmptyState from '~/components/common/EmptyState.vue'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import { useAuthStore } from '~/stores/authStore'
import type { MenuService } from '~/application/services/MenuService'
import type { Menu } from '~/domain/entities/User'
import type { CreateMenuDto } from '~/application/dto/index'

defineOptions({ name: 'MenusPage' })
definePageMeta({ middleware: 'auth' })

const toast   = useToast()
const confirm = useConfirm()
const auth    = useAuthStore()

// ── State ─────────────────────────────────────────────────────
const loading  = ref(false)
const saving   = ref(false)
const menus    = ref<Menu[]>([])
const search   = ref('')
const filterGroup   = ref<string | null>(null)
const filterEnabled = ref<string | null>(null)
const showDialog  = ref(false)
const editingMenu = ref<Menu | null>(null)
const errors = ref<Record<string, string>>({})

const emptyForm = (): CreateMenuDto => ({
  code: '', name: '', route: '', icon: 'pi pi-circle',
  group: '', sortOrder: 10, description: '', isEnabled: true, isPublic: false,
})
const form = ref<CreateMenuDto>(emptyForm())

// ── Computed ──────────────────────────────────────────────────
const existingGroups = computed(() => [...new Set(menus.value.map(m => m.group))].filter(Boolean).sort())

const groupOptions = computed(() => [
  { label: 'All Groups', value: null },
  ...existingGroups.value.map(g => ({ label: g, value: g })),
])

const enabledOptions = [
  { label: 'All Statuses', value: null },
  { label: 'Enabled', value: 'true' },
  { label: 'Disabled', value: 'false' },
]

const filtered = computed(() => {
  let list = menus.value
  if (search.value.trim()) {
    const q = search.value.toLowerCase()
    list = list.filter(m => m.name.toLowerCase().includes(q) || m.code.toLowerCase().includes(q))
  }
  if (filterGroup.value) list = list.filter(m => m.group === filterGroup.value)
  if (filterEnabled.value !== null) {
    const want = filterEnabled.value === 'true'
    list = list.filter(m => m.isEnabled === want)
  }
  return list
})

// ── Data loading ──────────────────────────────────────────────
async function load() {
  loading.value = true
  try {
    const service = getServiceSync<MenuService>(TOKENS.MenuService)
    menus.value = await service.getAll()
  } catch (err) {
    toast.add({ severity: 'error', summary: 'Error', detail: 'Failed to load menus', life: 3000 })
    console.error(err)
  } finally {
    loading.value = false
  }
}

// ── Dialog helpers ────────────────────────────────────────────
function openCreate() {
  editingMenu.value = null
  form.value = emptyForm()
  errors.value = {}
  showDialog.value = true
}

function openEdit(menu: Menu) {
  editingMenu.value = menu
  form.value = {
    code:        menu.code,
    name:        menu.name,
    route:       menu.route,
    icon:        menu.icon,
    group:       menu.group,
    sortOrder:   menu.sortOrder,
    description: menu.description,
    isEnabled:   menu.isEnabled,
    isPublic:    menu.isPublic,
  }
  errors.value = {}
  showDialog.value = true
}

function validate(): boolean {
  errors.value = {}
  if (!form.value.code.trim())  errors.value.code  = 'Code is required'
  if (!form.value.name.trim())  errors.value.name  = 'Name is required'
  if (!form.value.route.trim()) errors.value.route = 'Route is required'
  if (!form.value.group.trim()) errors.value.group = 'Group is required'
  return Object.keys(errors.value).length === 0
}

async function handleSubmit() {
  if (!validate()) return
  saving.value = true
  try {
    const service  = getServiceSync<MenuService>(TOKENS.MenuService)
    const actorId  = auth.currentUser?.id
    const actorName = auth.currentUser?.fullname

    if (editingMenu.value) {
      await service.update({ id: editingMenu.value.id, ...form.value }, actorId, actorName)
      toast.add({ severity: 'success', summary: 'Updated', detail: `Menu "${form.value.name}" updated`, life: 3000 })
    } else {
      await service.create(form.value, actorId, actorName)
      toast.add({ severity: 'success', summary: 'Created', detail: `Menu "${form.value.name}" created`, life: 3000 })
    }

    showDialog.value = false
    await load()
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    toast.add({ severity: 'error', summary: 'Error', detail: msg, life: 4000 })
  } finally {
    saving.value = false
  }
}

async function toggleEnabled(menu: Menu) {
  try {
    const service = getServiceSync<MenuService>(TOKENS.MenuService)
    await service.setEnabled(menu.id, !menu.isEnabled, auth.currentUser?.id, auth.currentUser?.fullname)
    toast.add({
      severity: 'success',
      summary: menu.isEnabled ? 'Disabled' : 'Enabled',
      detail: `Menu "${menu.name}" ${menu.isEnabled ? 'disabled' : 'enabled'}`,
      life: 2500,
    })
    await load()
  } catch (err: unknown) {
    toast.add({ severity: 'error', summary: 'Error', detail: String(err), life: 3000 })
  }
}

function confirmDelete(menu: Menu) {
  confirm.require({
    message: `Delete menu "${menu.name}"? This cannot be undone.`,
    header:  'Confirm Delete',
    icon:    'pi pi-exclamation-triangle',
    accept:  async () => {
      try {
        const service = getServiceSync<MenuService>(TOKENS.MenuService)
        await service.delete(menu.id, auth.currentUser?.id, auth.currentUser?.fullname)
        toast.add({ severity: 'success', summary: 'Deleted', detail: `Menu "${menu.name}" deleted`, life: 3000 })
        await load()
      } catch (err: unknown) {
        toast.add({ severity: 'error', summary: 'Error', detail: String(err), life: 3000 })
      }
    },
  })
}

onMounted(load)
</script>

<style lang="scss" scoped>
.page {
  padding: $space-6;
  max-width: 1200px;
}

.filter-bar {
  display: flex;
  gap: $space-3;
  flex-wrap: wrap;
  margin-bottom: $space-4;
}

.search-wrap { flex: 1; min-width: 220px; }
.search-input { width: 100%; }
.filter-select { min-width: 160px; }

.table-card {
  background: $color-surface;
  border: 1px solid $color-border;
  border-radius: $radius-lg;
  overflow: hidden;
}

.loading-row {
  display: flex;
  align-items: center;
  gap: $space-2;
  padding: $space-6;
  color: $color-text-secondary;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: $text-sm;

  th, td {
    padding: $space-3 $space-4;
    text-align: left;
    border-bottom: 1px solid $color-border;
  }

  th {
    background: $color-bg;
    font-weight: $font-semibold;
    color: $color-text-secondary;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  tbody tr:hover { background: $color-bg; }
}

.td-muted { color: $color-text-secondary; }
.td-route { font-family: $font-mono; font-size: $text-xs; color: $color-text-secondary; }

.code-badge {
  font-family: $font-mono;
  font-size: $text-xs;
  font-weight: $font-bold;
  background: $color-bg;
  border: 1px solid $color-border;
  padding: 2px 6px;
  border-radius: $radius-sm;
}

.menu-name {
  display: flex;
  align-items: center;
  gap: $space-2;
  font-weight: $font-medium;
}

.menu-icon { color: $color-primary; }

.pill {
  display: inline-block;
  font-size: 11px;
  font-weight: $font-medium;
  padding: 2px 8px;
  border-radius: $radius-full;

  &--active   { background: #d1fae5; color: #065f46; }
  &--inactive { background: #f3f4f6; color: #6b7280; }
  &--yes      { background: #dbeafe; color: #1e40af; }
  &--no       { background: #f3f4f6; color: #6b7280; }
}

.row-actions {
  display: flex;
  gap: 2px;
}

// Dialog form
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-4;
  padding-top: $space-2;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 6px;

  &--full { grid-column: 1 / -1; }
}

.form-label { font-size: $text-sm; font-weight: $font-medium; color: $color-text; }
.form-ctrl  { width: 100%; }
.form-hint  { font-size: $text-xs; color: $color-text-secondary; }
.form-err   { font-size: $text-xs; color: $color-danger; }
.req        { color: $color-danger; }

.toggle-row   { display: flex; align-items: center; gap: $space-2; padding-top: 4px; }
.toggle-label { font-size: $text-sm; color: $color-text; }

.empty-state { padding: $space-8; }
</style>
