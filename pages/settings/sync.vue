<template>
  <div class="page">
    <PageHeader
      title="Synchronization"
      subtitle="Remote server sync configuration and status"
      icon="pi pi-sync"
    />

    <!-- Connection Status Banner -->
    <div class="conn-banner" :class="connBannerClass">
      <i :class="connBannerIcon" />
      <span>{{ connBannerText }}</span>
    </div>

    <!-- Configuration Section -->
    <section class="settings-section">
      <h2 class="settings-section__title">Remote Server Configuration</h2>
      <p class="section-note">
        <i class="pi pi-info-circle" />
        Synchronization is <strong>optional</strong>. The app works fully offline without a remote server.
        Only configure this if you have a compatible REST API server.
      </p>

      <div class="form-grid">
        <div class="form-field form-field--full">
          <label for="api_url" class="form-label">API Base URL</label>
          <InputText
            id="api_url"
            v-model="form.apiUrl"
            class="form-control"
            placeholder="https://your-server.example.com/api"
            :disabled="form.enabled && syncing"
          />
          <small class="form-hint">Must be an HTTPS URL. Example: https://pos-server.example.com/api</small>
          <small v-if="errors.apiUrl" class="form-error">{{ errors.apiUrl }}</small>
        </div>

        <div class="form-field">
          <label for="sync_interval" class="form-label">Sync Interval (minutes)</label>
          <InputNumber
            id="sync_interval"
            v-model="form.intervalMinutes"
            class="form-control"
            :min="1"
            :max="1440"
            placeholder="30"
          />
          <small class="form-hint">How often to auto-sync (1–1440 min). Set to 0 to disable auto-sync.</small>
        </div>

        <div class="form-field">
          <label class="form-label">Synchronization Enabled</label>
          <div class="toggle-row">
            <ToggleSwitch v-model="form.enabled" />
            <span class="toggle-label">{{ form.enabled ? 'Enabled' : 'Disabled' }}</span>
          </div>
        </div>
      </div>

      <div class="action-row">
        <Button label="Save Configuration" icon="pi pi-check" :loading="saving" @click="handleSave" />
        <Button label="Test Connection" icon="pi pi-wifi" severity="secondary" :loading="testing" @click="handleTest" />
        <Button
          label="Sync Now"
          icon="pi pi-sync"
          severity="info"
          :loading="syncing"
          :disabled="!form.enabled || !form.apiUrl"
          @click="handleSyncNow"
        />
      </div>
    </section>

    <!-- Queue Stats -->
    <section class="settings-section">
      <h2 class="settings-section__title">Sync Queue Status</h2>
      <div class="queue-stats">
        <div v-for="stat in queueStats" :key="stat.label" class="queue-stat" :class="stat.class">
          <span class="queue-stat__count">{{ stat.count }}</span>
          <span class="queue-stat__label">{{ stat.label }}</span>
        </div>
      </div>

      <div v-if="conflictItems.length > 0" class="conflicts-section">
        <h3 class="conflicts-title">
          <i class="pi pi-exclamation-triangle" /> Conflicts ({{ conflictItems.length }})
        </h3>
        <div v-for="item in conflictItems" :key="item.id" class="conflict-row">
          <div class="conflict-info">
            <span class="conflict-entity">{{ item.entity }}</span>
            <span class="conflict-id">{{ item.entityId }}</span>
            <span class="conflict-error">{{ item.lastError }}</span>
          </div>
          <div class="conflict-actions">
            <Button
              label="Keep Local"
              size="small"
              icon="pi pi-arrow-up"
              @click="resolveConflict(item.id, 'keep_local')"
            />
            <Button
              label="Discard"
              size="small"
              severity="secondary"
              icon="pi pi-trash"
              @click="resolveConflict(item.id, 'discard')"
            />
          </div>
        </div>
      </div>
    </section>

    <!-- Sync History -->
    <section class="settings-section">
      <h2 class="settings-section__title">Sync History</h2>
      <div v-if="loadingLogs" class="loading-row">
        <i class="pi pi-spin pi-spinner" /> Loading…
      </div>
      <div v-else-if="syncLogs.length === 0" class="empty-hint">No sync history yet.</div>
      <div v-else class="sync-log-list">
        <div v-for="log in syncLogs" :key="log.id" class="sync-log-row">
          <div class="sync-log-status">
            <i :class="syncLogIcon(log.status)" />
          </div>
          <div class="sync-log-body">
            <div class="sync-log-meta">
              <span class="sync-log-time">{{ formatTs(log.startedAt) }}</span>
              <span class="sync-log-badge" :class="`sync-log-badge--${log.status}`">{{ log.status }}</span>
            </div>
            <div class="sync-log-detail">
              ↑ {{ log.uploaded }} uploaded · ↓ {{ log.downloaded }} downloaded · {{ log.errors }} errors
            </div>
            <div v-if="log.message" class="sync-log-msg">{{ log.message }}</div>
          </div>
        </div>
      </div>

      <Button
        v-if="syncLogs.length > 0"
        label="Refresh"
        icon="pi pi-refresh"
        size="small"
        severity="secondary"
        style="margin-top: 0.75rem;"
        @click="loadLogs"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import InputText from 'primevue/inputtext'
import InputNumber from 'primevue/inputnumber'
import ToggleSwitch from 'primevue/toggleswitch'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import PageHeader from '~/components/common/PageHeader.vue'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { SettingsService } from '~/application/services/SettingsService'
import type { SyncService } from '~/application/services/SyncService'
import type { SyncQueueItem } from '~/domain/entities/Order'
import type { SyncLog, SyncLogStatus } from '~/infrastructure/repositories/SyncLogRepository'
import { RemoteApiAdapter } from '~/infrastructure/adapters/RemoteApiAdapter'

defineOptions({ name: 'SettingsSyncPage' })

const toast = useToast()

const saving   = ref(false)
const testing  = ref(false)
const syncing  = ref(false)
const loadingLogs = ref(false)
const errors   = ref<Record<string, string>>({})

const form = ref({
  apiUrl:          '',
  enabled:         false,
  intervalMinutes: 30,
})

const connectionStatus = ref<'unknown' | 'ok' | 'error'>('unknown')
const conflictItems    = ref<SyncQueueItem[]>([])
const syncLogs         = ref<SyncLog[]>([])

interface QueueStat { label: string; count: number; class: string }
const queueStats = ref<QueueStat[]>([])

// --- Computed ---
const connBannerClass = computed(() => ({
  'conn-banner--ok':      connectionStatus.value === 'ok',
  'conn-banner--error':   connectionStatus.value === 'error',
  'conn-banner--unknown': connectionStatus.value === 'unknown',
}))
const connBannerIcon = computed(() => ({
  'pi pi-check-circle':  connectionStatus.value === 'ok',
  'pi pi-times-circle':  connectionStatus.value === 'error',
  'pi pi-wifi':          connectionStatus.value === 'unknown',
}))
const connBannerText = computed(() => {
  if (connectionStatus.value === 'ok')    return 'Remote server is reachable.'
  if (connectionStatus.value === 'error') return 'Cannot reach remote server.'
  return 'Connection not tested yet.'
})

// --- Methods ---
async function loadConfig() {
  try {
    const service = getServiceSync<SettingsService>(TOKENS.SettingsService)
    form.value.apiUrl          = await service.get('sync_api_url', '')
    form.value.enabled         = await service.getBoolean('sync_enabled', false)
    form.value.intervalMinutes = Number(await service.get('sync_interval_minutes', '30'))
  } catch (err) {
    console.error('Failed to load sync config:', err)
  }
}

async function loadQueueStats() {
  try {
    const syncService = getServiceSync<SyncService>(TOKENS.SyncService)
    const stats = await syncService.getQueueStats()
    queueStats.value = [
      { label: 'Pending',  count: stats['pending']  ?? 0, class: 'queue-stat--pending' },
      { label: 'Syncing',  count: stats['syncing']  ?? 0, class: 'queue-stat--syncing' },
      { label: 'Synced',   count: stats['synced']   ?? 0, class: 'queue-stat--synced' },
      { label: 'Failed',   count: stats['failed']   ?? 0, class: 'queue-stat--failed' },
      { label: 'Conflict', count: stats['conflict'] ?? 0, class: 'queue-stat--conflict' },
    ]
    conflictItems.value = await syncService.getConflicts()
  } catch (err) {
    console.error('Failed to load queue stats:', err)
  }
}

async function loadLogs() {
  loadingLogs.value = true
  try {
    const syncService = getServiceSync<SyncService>(TOKENS.SyncService)
    syncLogs.value = await syncService.getRecentLogs(20)
  } catch (err) {
    console.error('Failed to load sync logs:', err)
  } finally {
    loadingLogs.value = false
  }
}

async function handleSave() {
  errors.value = {}
  if (form.value.enabled && !form.value.apiUrl.trim()) {
    errors.value.apiUrl = 'API URL is required when synchronization is enabled.'
    return
  }
  if (form.value.apiUrl && !form.value.apiUrl.startsWith('https://')) {
    errors.value.apiUrl = 'API URL must use HTTPS.'
    return
  }

  saving.value = true
  try {
    const service = getServiceSync<SettingsService>(TOKENS.SettingsService)
    await service.setMany({
      sync_api_url:          form.value.apiUrl,
      sync_enabled:          String(form.value.enabled),
      sync_interval_minutes: String(form.value.intervalMinutes),
    })
    toast.add({ severity: 'success', summary: 'Saved', detail: 'Sync configuration saved', life: 3000 })
  } catch (err) {
    toast.add({ severity: 'error', summary: 'Error', detail: 'Failed to save configuration', life: 3000 })
    console.error(err)
  } finally {
    saving.value = false
  }
}

async function handleTest() {
  if (!form.value.apiUrl) {
    toast.add({ severity: 'warn', summary: 'No URL', detail: 'Enter an API URL first', life: 3000 })
    return
  }
  testing.value = true
  connectionStatus.value = 'unknown'
  try {
    const adapter = new RemoteApiAdapter({ baseUrl: form.value.apiUrl, timeoutMs: 8000 })
    const ok = await adapter.testConnection()
    connectionStatus.value = ok ? 'ok' : 'error'
    toast.add({
      severity: ok ? 'success' : 'error',
      summary:  ok ? 'Connected' : 'Connection Failed',
      detail:   ok ? 'Remote server is reachable.' : 'Could not reach the remote server.',
      life: 4000,
    })
  } catch (err) {
    connectionStatus.value = 'error'
    toast.add({ severity: 'error', summary: 'Error', detail: String(err), life: 4000 })
  } finally {
    testing.value = false
  }
}

async function handleSyncNow() {
  syncing.value = true
  try {
    const syncService = getServiceSync<SyncService>(TOKENS.SyncService)
    const adapter = new RemoteApiAdapter({ baseUrl: form.value.apiUrl, timeoutMs: 15_000 })
    const result = await syncService.runSync(adapter)

    const severity = result.status === 'success' ? 'success'
      : result.status === 'partial' ? 'warn'
      : result.status === 'skipped' ? 'info'
      : 'error'

    toast.add({
      severity,
      summary: `Sync ${result.status}`,
      detail:  result.message,
      life: 5000,
    })

    await loadQueueStats()
    await loadLogs()
  } catch (err) {
    toast.add({ severity: 'error', summary: 'Sync Error', detail: String(err), life: 5000 })
    console.error(err)
  } finally {
    syncing.value = false
  }
}

async function resolveConflict(itemId: string, resolution: 'keep_local' | 'discard') {
  try {
    const syncService = getServiceSync<SyncService>(TOKENS.SyncService)
    await syncService.resolveConflict(itemId, resolution)
    toast.add({ severity: 'success', summary: 'Resolved', detail: `Conflict resolved: ${resolution}`, life: 3000 })
    await loadQueueStats()
  } catch (err) {
    toast.add({ severity: 'error', summary: 'Error', detail: String(err), life: 3000 })
  }
}

function syncLogIcon(status: SyncLogStatus): string {
  const map: Record<SyncLogStatus, string> = {
    running: 'pi pi-spin pi-spinner',
    success: 'pi pi-check-circle text-success',
    failed:  'pi pi-times-circle text-danger',
    partial: 'pi pi-exclamation-triangle text-warn',
  }
  return map[status] ?? 'pi pi-circle'
}

function formatTs(ts: string): string {
  return new Date(ts).toLocaleString('id-ID')
}

onMounted(async () => {
  await loadConfig()
  await loadQueueStats()
  await loadLogs()
})
</script>

<style lang="scss" scoped>
.page {
  padding: $spacing-lg;
  max-width: 860px;
}

.conn-banner {
  display: flex;
  align-items: center;
  gap: $spacing-sm;
  padding: $spacing-sm $spacing-md;
  border-radius: $radius-md;
  margin-bottom: $spacing-lg;
  font-size: 0.875rem;
  font-weight: 500;

  &--ok      { background: #d1fae5; color: #065f46; }
  &--error   { background: #fee2e2; color: #991b1b; }
  &--unknown { background: $color-surface; color: $color-muted; border: 1px solid $color-border; }
}

.settings-section {
  background: $color-surface;
  border: 1px solid $color-border;
  border-radius: $radius-md;
  padding: $spacing-lg;
  margin-bottom: $spacing-lg;

  &__title {
    font-size: 0.95rem;
    font-weight: 600;
    color: $color-text;
    margin: 0 0 $spacing-md;
    padding-bottom: $spacing-sm;
    border-bottom: 1px solid $color-border;
  }
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: $spacing-md;
  margin-bottom: $spacing-md;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 6px;

  &--full { grid-column: 1 / -1; }
}

.form-label { font-size: 0.85rem; font-weight: 500; color: $color-text; }
.form-control { width: 100%; }
.form-hint { color: $color-muted; font-size: 0.78rem; }
.form-error { color: $color-danger; font-size: 0.78rem; }

.toggle-row {
  display: flex;
  align-items: center;
  gap: $spacing-sm;
  padding-top: 4px;
}
.toggle-label { font-size: 0.875rem; color: $color-text; }

.action-row {
  display: flex;
  gap: $spacing-sm;
  flex-wrap: wrap;
}

.section-note {
  background: #dbeafe;
  border-left: 3px solid $color-primary;
  border-radius: $radius-sm;
  padding: $spacing-sm $spacing-md;
  font-size: 0.85rem;
  color: $color-text;
  margin-bottom: $spacing-md;
  display: flex;
  gap: $spacing-sm;
  align-items: flex-start;
}

// Queue stats
.queue-stats {
  display: flex;
  gap: $spacing-md;
  flex-wrap: wrap;
  margin-bottom: $spacing-md;
}

.queue-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 80px;
  padding: $spacing-sm $spacing-md;
  background: $color-bg;
  border: 2px solid $color-border;
  border-radius: $radius-md;

  &__count { font-size: 1.5rem; font-weight: 700; line-height: 1; }
  &__label { font-size: 0.75rem; color: $color-muted; margin-top: 4px; }

  &--pending  { border-color: #f59e0b; .queue-stat__count { color: #f59e0b; } }
  &--syncing  { border-color: $color-primary; .queue-stat__count { color: $color-primary; } }
  &--synced   { border-color: $color-success; .queue-stat__count { color: $color-success; } }
  &--failed   { border-color: $color-danger; .queue-stat__count { color: $color-danger; } }
  &--conflict { border-color: #7c3aed; .queue-stat__count { color: #7c3aed; } }
}

// Conflicts
.conflicts-section { margin-top: $spacing-md; }
.conflicts-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: $color-danger;
  margin: 0 0 $spacing-sm;
  display: flex;
  align-items: center;
  gap: 6px;
}

.conflict-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: $spacing-sm $spacing-md;
  background: #fff1f2;
  border: 1px solid #fecdd3;
  border-radius: $radius-sm;
  margin-bottom: 6px;
  gap: $spacing-md;
}

.conflict-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}
.conflict-entity  { font-size: 0.8rem; font-weight: 600; color: $color-text; text-transform: uppercase; }
.conflict-id      { font-size: 0.75rem; color: $color-muted; font-family: monospace; }
.conflict-error   { font-size: 0.75rem; color: $color-danger; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.conflict-actions { display: flex; gap: 6px; flex-shrink: 0; }

// Sync log
.sync-log-list { display: flex; flex-direction: column; gap: 8px; }

.sync-log-row {
  display: flex;
  gap: $spacing-sm;
  align-items: flex-start;
  padding: $spacing-sm $spacing-md;
  background: $color-bg;
  border: 1px solid $color-border;
  border-radius: $radius-sm;
}

.sync-log-status { font-size: 1.1rem; padding-top: 2px; }
.sync-log-body   { flex: 1; }
.sync-log-meta   { display: flex; align-items: center; gap: $spacing-sm; margin-bottom: 2px; }
.sync-log-time   { font-size: 0.8rem; color: $color-muted; }
.sync-log-detail { font-size: 0.8rem; color: $color-text; }
.sync-log-msg    { font-size: 0.75rem; color: $color-muted; margin-top: 2px; }

.sync-log-badge {
  font-size: 0.7rem;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 999px;
  text-transform: uppercase;

  &--success { background: #d1fae5; color: #065f46; }
  &--failed  { background: #fee2e2; color: #991b1b; }
  &--partial { background: #fef3c7; color: #92400e; }
  &--running { background: #dbeafe; color: #1e40af; }
}

.empty-hint { color: $color-muted; font-size: 0.875rem; }
.loading-row { display: flex; align-items: center; gap: $spacing-sm; color: $color-muted; }
.text-success { color: $color-success; }
.text-danger  { color: $color-danger; }
.text-warn    { color: #f59e0b; }
</style>
