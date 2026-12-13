<template>
  <div>
    <PageHeader title="Sessions" subtitle="View and manage active user sessions">
      <template #actions>
        <Select
          v-model="filterUser"
          :options="userOptions"
          option-label="label"
          option-value="value"
          placeholder="All Users"
          style="min-width: 200px"
          @change="load"
        />
        <Select
          v-model="filterActive"
          :options="activeOptions"
          option-label="label"
          option-value="value"
          placeholder="All Sessions"
          style="min-width: 160px"
          @change="load"
        />
      </template>
    </PageHeader>

    <div class="card-surface">
      <DataTable :value="sessions" :loading="isLoading" striped-rows data-key="id">
        <template #empty>
          <EmptyState title="No sessions found" />
        </template>

        <Column field="username" header="User">
          <template #body="{ data }">
            <div>
              <p class="text-weight-medium">{{ data.fullname }}</p>
              <p class="text-muted text-sm">@{{ data.username }}</p>
            </div>
          </template>
        </Column>

        <Column field="roleName" header="Role">
          <template #body="{ data }">
            <Tag :value="data.roleName" severity="secondary" />
          </template>
        </Column>

        <Column field="isActive" header="Status">
          <template #body="{ data }">
            <StatusBadge :value="data.isActive ? 'active' : 'inactive'" :dot="true">
              {{ data.isActive ? 'Active' : 'Ended' }}
            </StatusBadge>
          </template>
        </Column>

        <Column field="lastSeenAt" header="Last Seen" sortable>
          <template #body="{ data }">{{ formatDateTime(data.lastSeenAt) }}</template>
        </Column>

        <Column field="createdAt" header="Started" sortable>
          <template #body="{ data }">{{ formatDateTime(data.createdAt) }}</template>
        </Column>

        <Column field="expiresAt" header="Expires">
          <template #body="{ data }">{{ formatDateTime(data.expiresAt) }}</template>
        </Column>

        <Column header="Actions" style="width: 100px">
          <template #body="{ data }">
            <Button
              v-if="data.isActive"
              icon="pi pi-ban"
              text
              size="small"
              severity="danger"
              aria-label="Revoke session"
              @click="revokeSession(data.id)"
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
import Tag from 'primevue/tag'
import { getServiceSync } from '~/infrastructure/container/ServiceContainer'
import type { SessionManagementService } from '~/application/services/SessionManagementService'
import type { UserSession } from '~/domain/entities/User'
import { useAuthStore } from '~/stores/authStore'
import { DomainError } from '~/domain/errors/DomainErrors'

defineOptions({ name: 'SessionsPage' })
definePageMeta({ middleware: 'auth' })

const toast   = useToast()
const auth    = useAuthStore()
const sessions = ref<UserSession[]>([])
const isLoading = ref(false)
const filterUser   = ref<string | null>(null)
const filterActive = ref<boolean | null>(null)

const activeOptions = [
  { label: 'All Sessions', value: null },
  { label: 'Active only',  value: true },
  { label: 'Ended only',   value: false },
]

// Build user options from loaded sessions
const userOptions = computed(() => {
  const seen = new Set<string>()
  const opts: Array<{ label: string; value: string }> = []
  for (const s of sessions.value) {
    if (!seen.has(s.userId)) {
      seen.add(s.userId)
      opts.push({ label: `${s.fullname} (@${s.username})`, value: s.userId })
    }
  }
  return [{ label: 'All Users', value: null as unknown as string }, ...opts]
})

function svc() { return getServiceSync<SessionManagementService>('SessionManagementService') }

async function load() {
  isLoading.value = true
  try {
    sessions.value = await svc().getAll({
      userId: filterUser.value ?? undefined,
      isActive: filterActive.value ?? undefined,
    })
  } catch (err) {
    toast.add({ severity: 'error', summary: 'Error', detail: err instanceof DomainError ? err.message : 'Failed to load', life: 5000 })
  } finally {
    isLoading.value = false
  }
}

async function revokeSession(id: string) {
  try {
    await svc().revoke(id, auth.currentUser?.userId, auth.currentUser?.username)
    toast.add({ severity: 'success', summary: 'Session Revoked', life: 3000 })
    await load()
  } catch (err) {
    toast.add({ severity: 'error', summary: 'Error', detail: err instanceof DomainError ? err.message : 'Failed', life: 5000 })
  }
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

onMounted(load)
</script>

<style lang="scss" scoped>
.card-surface { @include card; overflow: hidden; }
.text-weight-medium { font-weight: $font-medium; font-size: $text-sm; color: $color-text; }
.text-muted { color: $color-text-muted; }
.text-sm { font-size: $text-xs; }
</style>
