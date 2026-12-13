<template>
  <div>
    <PageHeader title="Access Matrix" subtitle="Configure permissions per role">
      <template #actions>
        <Select
          v-model="selectedRoleId"
          :options="roleOptions"
          option-label="label"
          option-value="value"
          placeholder="Select a role"
          style="min-width: 220px"
          @change="loadPermissions"
        />
        <Button
          label="Save Permissions"
          icon="pi pi-save"
          :disabled="!selectedRoleId"
          :loading="isSaving"
          @click="savePermissions"
        />
      </template>
    </PageHeader>

    <div v-if="!selectedRoleId" class="select-hint">
      <EmptyState icon="pi pi-lock" title="Select a role" description="Choose a role from the dropdown to manage its permissions." />
    </div>

    <div v-else class="card-surface">
      <!-- Quick actions -->
      <div class="matrix-toolbar">
        <Button label="Select All" size="small" text @click="selectAll" />
        <Button label="Deselect All" size="small" text severity="secondary" @click="deselectAll" />
      </div>

      <DataTable :value="permissionRows" :loading="isLoading" striped-rows data-key="menuCode">
        <Column field="menuName" header="Menu" style="min-width: 180px">
          <template #body="{ data }">
            <div class="menu-cell">
              <i :class="data.icon" class="menu-cell__icon" aria-hidden="true" />
              <div>
                <p class="menu-cell__name">{{ data.menuName }}</p>
                <p class="menu-cell__group">{{ data.group }}</p>
              </div>
            </div>
          </template>
        </Column>

        <Column v-for="perm in permissionColumns" :key="perm.key" :header="perm.label" style="width: 90px; text-align: center">
          <template #body="{ data }">
            <Checkbox
              v-model="data[perm.key]"
              :binary="true"
              :aria-label="`${perm.label} for ${data.menuName}`"
            />
          </template>
        </Column>
      </DataTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useToast } from 'primevue/usetoast'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Button from 'primevue/button'
import Select from 'primevue/select'
import Checkbox from 'primevue/checkbox'
import { useRoles } from '~/composables/useRoles'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { RoleService } from '~/application/services/RoleService'
import type { MenuService } from '~/application/services/MenuService'
import { useAuthStore } from '~/stores/authStore'
import { DomainError } from '~/domain/errors/DomainErrors'

defineOptions({ name: 'AccessMatrixPage' })
definePageMeta({ middleware: 'auth' })

const toast    = useToast()
const auth     = useAuthStore()
const { roles, load: loadRoles } = useRoles()

const selectedRoleId = ref<string | null>(null)
const isLoading      = ref(false)
const isSaving       = ref(false)

const permissionColumns = [
  { key: 'canView',      label: 'View' },
  { key: 'canCreate',    label: 'Create' },
  { key: 'canEdit',      label: 'Edit' },
  { key: 'canDelete',    label: 'Delete' },
  { key: 'canConfigure', label: 'Configure' },
]

interface PermRow {
  menuCode: string; menuName: string; icon: string; group: string
  canView: boolean; canCreate: boolean; canEdit: boolean; canDelete: boolean; canConfigure: boolean
}

const permissionRows = ref<PermRow[]>([])

const roleOptions = computed(() =>
  roles.value.map(r => ({ label: r.name, value: r.id })),
)

async function loadPermissions() {
  if (!selectedRoleId.value) return
  isLoading.value = true
  try {
    const roleSvc = getServiceSync<RoleService>(TOKENS.RoleService)
    const menuSvc = getServiceSync<MenuService>(TOKENS.MenuService)

    const [menus, perms] = await Promise.all([
      menuSvc.getAll(),
      roleSvc.getPermissions(selectedRoleId.value),
    ])

    const permMap = new Map(perms.map(p => [p.menuCode, p]))

    permissionRows.value = menus.map(m => {
      const p = permMap.get(m.code)
      return {
        menuCode: m.code, menuName: m.name, icon: m.icon, group: m.group,
        canView:      p?.canView      ?? false,
        canCreate:    p?.canCreate    ?? false,
        canEdit:      p?.canEdit      ?? false,
        canDelete:    p?.canDelete    ?? false,
        canConfigure: p?.canConfigure ?? false,
      }
    })
  } catch (err) {
    toast.add({ severity: 'error', summary: 'Error', detail: err instanceof DomainError ? err.message : 'Failed to load', life: 5000 })
  } finally {
    isLoading.value = false
  }
}

async function savePermissions() {
  if (!selectedRoleId.value) return
  isSaving.value = true
  try {
    const roleSvc = getServiceSync<RoleService>(TOKENS.RoleService)
    await roleSvc.savePermissions(
      {
        roleId: selectedRoleId.value,
        permissions: permissionRows.value.map(r => ({
          menuCode: r.menuCode, canView: r.canView, canCreate: r.canCreate,
          canEdit: r.canEdit, canDelete: r.canDelete, canConfigure: r.canConfigure,
        })),
      },
      auth.currentUser?.userId,
      auth.currentUser?.username,
    )
    toast.add({ severity: 'success', summary: 'Permissions Saved', life: 3000 })
  } catch (err) {
    toast.add({ severity: 'error', summary: 'Error', detail: err instanceof DomainError ? err.message : 'Failed to save', life: 5000 })
  } finally {
    isSaving.value = false
  }
}

function selectAll() {
  permissionRows.value.forEach(r => {
    r.canView = r.canCreate = r.canEdit = r.canDelete = r.canConfigure = true
  })
}

function deselectAll() {
  permissionRows.value.forEach(r => {
    r.canView = r.canCreate = r.canEdit = r.canDelete = r.canConfigure = false
  })
}

onMounted(async () => { await loadRoles() })
</script>

<style lang="scss" scoped>
.card-surface { @include card; overflow: hidden; }
.select-hint { padding: $space-8; }

.matrix-toolbar {
  @include flex-start;
  gap: $space-2;
  padding: $space-3 $space-4;
  border-bottom: 1px solid $color-border;
}

.menu-cell {
  @include flex-start;
  gap: $space-3;

  &__icon { font-size: $text-md; color: $color-text-muted; width: 20px; }
  &__name { font-size: $text-sm; font-weight: $font-medium; color: $color-text; }
  &__group { font-size: $text-xs; color: $color-text-muted; }
}
</style>
