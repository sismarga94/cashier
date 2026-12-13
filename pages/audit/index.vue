<template>
  <div>
    <PageHeader title="Audit Log" subtitle="System activity trail — read only">
      <template #actions>
        <DatePicker v-model="dateRange" selection-mode="range" placeholder="Filter by date" show-button-bar date-format="dd/mm/yy" />
        <Select v-model="filterEntity" :options="entityOptions" option-label="label" option-value="value" placeholder="All Entities" style="min-width:160px" @change="load" />
        <Select v-model="filterAction" :options="actionOptions" option-label="label" option-value="value" placeholder="All Actions" style="min-width:160px" @change="load" />
        <Button icon="pi pi-refresh" outlined aria-label="Refresh" @click="load" />
      </template>
    </PageHeader>

    <div class="card-surface">
      <DataTable :value="logs" :loading="isLoading" striped-rows data-key="id">
        <template #empty>
          <EmptyState title="No audit records found" description="Adjust the filters to find specific records." />
        </template>

        <Column field="timestamp" header="Time" sortable style="width:170px">
          <template #body="{ data }">{{ formatDateTime(data.timestamp) }}</template>
        </Column>

        <Column field="userName" header="User" style="width:140px">
          <template #body="{ data }">
            <span v-if="data.userName">@{{ data.userName }}</span>
            <span v-else class="text-muted">System</span>
          </template>
        </Column>

        <Column field="entity" header="Entity" style="width:130px" />

        <Column field="action" header="Action" style="width:130px">
          <template #body="{ data }">
            <Tag :value="data.action" :severity="actionSeverity(data.action)" />
          </template>
        </Column>

        <Column field="description" header="Description" />

        <Column header="Detail" style="width:80px">
          <template #body="{ data }">
            <Button
              v-if="data.beforeValue !== undefined || data.afterValue !== undefined"
              icon="pi pi-eye"
              text
              size="small"
              aria-label="View detail"
              @click="viewDetail(data)"
            />
          </template>
        </Column>
      </DataTable>

      <Paginator v-if="total > limit" :rows="limit" :total-records="total" :first="(currentPage - 1) * limit" @page="onPage" />
    </div>

    <!-- Detail Dialog -->
    <Dialog v-model:visible="showDetail" header="Audit Detail" :style="{ width: '560px' }" modal>
      <div v-if="detailLog" class="detail">
        <div class="detail__row"><span class="detail__label">Timestamp</span><span>{{ formatDateTime(detailLog.timestamp) }}</span></div>
        <div class="detail__row"><span class="detail__label">User</span><span>{{ detailLog.userName ?? 'System' }}</span></div>
        <div class="detail__row"><span class="detail__label">Entity</span><span>{{ detailLog.entity }}</span></div>
        <div class="detail__row"><span class="detail__label">Action</span><span>{{ detailLog.action }}</span></div>
        <div class="detail__row"><span class="detail__label">Description</span><span>{{ detailLog.description }}</span></div>
        <template v-if="detailLog.beforeValue !== undefined">
          <p class="detail__section-title">Before</p>
          <pre class="detail__json">{{ JSON.stringify(detailLog.beforeValue, null, 2) }}</pre>
        </template>
        <template v-if="detailLog.afterValue !== undefined">
          <p class="detail__section-title">After</p>
          <pre class="detail__json">{{ JSON.stringify(detailLog.afterValue, null, 2) }}</pre>
        </template>
      </div>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { useToast } from 'primevue/usetoast'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Button from 'primevue/button'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import Paginator from 'primevue/paginator'
import Dialog from 'primevue/dialog'
import DatePicker from 'primevue/datepicker'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { AuditService } from '~/application/services/AuditService'
import { DomainError } from '~/domain/errors/DomainErrors'

defineOptions({ name: 'AuditPage' })
definePageMeta({ middleware: 'auth' })

const toast = useToast()

interface AuditRecord {
  id: string; timestamp: string; source: string
  userId?: string; userName?: string; entity: string; action: string
  description: string; entityId?: string
  beforeValue?: unknown; afterValue?: unknown
}

const logs        = ref<AuditRecord[]>([])
const isLoading   = ref(false)
const total       = ref(0)
const currentPage = ref(1)
const limit       = ref(20)
const dateRange   = ref<Date[] | null>(null)
const filterEntity = ref<string | null>(null)
const filterAction = ref<string | null>(null)
const showDetail  = ref(false)
const detailLog   = ref<AuditRecord | null>(null)

const entityOptions = [
  { label: 'All Entities', value: null },
  ...['User','Role','Menu','RolePermission','UserSession','Order','Payment','Product','Stock','Store','System'].map(e => ({ label: e, value: e })),
]

const actionOptions = [
  { label: 'All Actions', value: null },
  ...['LOGIN','LOGOUT','CREATE','UPDATE','DELETE','PAYMENT','STOCK_ADJUSTMENT','SYNC','CONFIG_CHANGE','FORCE_LOGOUT','PASSWORD_CHANGE'].map(a => ({ label: a, value: a })),
]

function svc() { return getServiceSync<AuditService>(TOKENS.AuditService) }

async function load() {
  isLoading.value = true
  try {
    const [from, to] = dateRange.value ?? [null, null]
    const rows = await svc().findAll({
      entity:   filterEntity.value ?? undefined,
      action:   filterAction.value ?? undefined,
      fromDate: from ? from.toISOString() : undefined,
      toDate:   to ? to.toISOString() : undefined,
      limit:    limit.value,
      offset:   (currentPage.value - 1) * limit.value,
    })
    logs.value  = rows
    total.value = await svc().countAll({
      entity:   filterEntity.value ?? undefined,
      action:   filterAction.value ?? undefined,
      fromDate: from ? from.toISOString() : undefined,
      toDate:   to ? to.toISOString() : undefined,
    })
  } catch (err) {
    toast.add({ severity: 'error', summary: 'Error', detail: err instanceof DomainError ? err.message : 'Failed', life: 5000 })
  } finally {
    isLoading.value = false
  }
}

function onPage(e: { page: number }) { currentPage.value = e.page + 1; load() }

function viewDetail(log: AuditRecord) { detailLog.value = log; showDetail.value = true }

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function actionSeverity(action: string) {
  if (['DELETE','FORCE_LOGOUT'].includes(action)) return 'danger'
  if (['LOGIN','LOGOUT'].includes(action)) return 'info'
  if (['PAYMENT','STOCK_ADJUSTMENT'].includes(action)) return 'warn'
  return 'secondary'
}

watch(dateRange, (val) => { if (!val || val[1]) load() })
onMounted(load)
</script>

<style lang="scss" scoped>
.card-surface { @include card; overflow: hidden; }
.text-muted { color: $color-text-muted; font-style: italic; }
.detail {
  display: flex; flex-direction: column; gap: $space-3;

  &__row { @include flex-between; gap: $space-4; font-size: $text-sm; border-bottom: 1px solid $color-border; padding-bottom: $space-3; }
  &__label { font-weight: $font-semibold; color: $color-text-secondary; min-width: 100px; }
  &__section-title { font-weight: $font-semibold; font-size: $text-sm; color: $color-text; margin-top: $space-2; }
  &__json {
    background: $color-surface-raised; border: 1px solid $color-border; border-radius: $radius-md;
    padding: $space-3; font-size: $text-xs; overflow-x: auto; white-space: pre-wrap;
    font-family: $font-mono; max-height: 200px; overflow-y: auto;
  }
}
</style>
