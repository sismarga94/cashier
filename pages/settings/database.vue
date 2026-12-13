<template>
  <div class="page">
    <PageHeader
      title="Database"
      subtitle="Database status, backup and restore"
      icon="pi pi-database"
    />

    <!-- Status Cards -->
    <div class="db-cards">
      <div class="db-card">
        <i class="pi pi-info-circle db-card__icon" />
        <div class="db-card__body">
          <p class="db-card__label">Database Type</p>
          <p class="db-card__value">{{ dbInfo.type }}</p>
        </div>
      </div>
      <div class="db-card" :class="dbInfo.status === 'Ready' ? 'db-card--ok' : 'db-card--err'">
        <i :class="dbInfo.status === 'Ready' ? 'pi pi-check-circle' : 'pi pi-times-circle'" class="db-card__icon" />
        <div class="db-card__body">
          <p class="db-card__label">Status</p>
          <p class="db-card__value">{{ dbInfo.status }}</p>
        </div>
      </div>
      <div class="db-card">
        <i class="pi pi-code db-card__icon" />
        <div class="db-card__body">
          <p class="db-card__label">Schema Version</p>
          <p class="db-card__value">{{ dbInfo.version }}</p>
        </div>
      </div>
      <div class="db-card">
        <i class="pi pi-calendar db-card__icon" />
        <div class="db-card__body">
          <p class="db-card__label">Last Migration</p>
          <p class="db-card__value">{{ dbInfo.lastMigration }}</p>
        </div>
      </div>
    </div>

    <!-- Table Stats -->
    <section class="settings-section">
      <h2 class="settings-section__title">Table Summary</h2>
      <div v-if="loadingStats" class="loading-row">
        <i class="pi pi-spin pi-spinner" /> Loading…
      </div>
      <div v-else class="table-grid">
        <div v-for="stat in tableStats" :key="stat.table" class="table-stat">
          <span class="table-stat__name">{{ stat.table }}</span>
          <span class="table-stat__count">{{ stat.count.toLocaleString('id-ID') }} rows</span>
        </div>
      </div>
    </section>

    <!-- Backup & Restore -->
    <section class="settings-section">
      <h2 class="settings-section__title">Backup &amp; Restore</h2>
      <p class="section-note">
        <i class="pi pi-info-circle" />
        Backup exports all local data as a JSON file. Restore imports a previously exported backup.
        <strong>Restoring will overwrite all current local data.</strong>
      </p>

      <div class="action-row">
        <Button
          label="Export Backup"
          icon="pi pi-download"
          :loading="exporting"
          @click="handleExport"
        />
        <Button
          label="Import Backup"
          icon="pi pi-upload"
          severity="secondary"
          :loading="importing"
          @click="triggerImport"
        />
        <input
          ref="fileInput"
          type="file"
          accept=".json"
          style="display:none"
          @change="handleImport"
        />
      </div>

      <div v-if="lastBackupAt" class="backup-info">
        <i class="pi pi-check" /> Last exported: {{ lastBackupAt }}
      </div>
    </section>

    <!-- Danger Zone -->
    <section class="settings-section settings-section--danger">
      <h2 class="settings-section__title">Danger Zone</h2>
      <p class="section-note">
        <i class="pi pi-exclamation-triangle" />
        These operations are irreversible. Use with caution.
      </p>
      <div class="action-row">
        <Button
          label="Clear Sync Queue"
          icon="pi pi-trash"
          severity="warn"
          @click="confirmClearQueue"
        />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import { useConfirm } from 'primevue/useconfirm'
import PageHeader from '~/components/common/PageHeader.vue'
import { getDb, getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { SettingsService } from '~/application/services/SettingsService'
import { platformDetector } from '~/infrastructure/platform/PlatformDetector'

defineOptions({ name: 'SettingsDatabasePage' })

const toast    = useToast()
const confirm  = useConfirm()
const fileInput = ref<HTMLInputElement | null>(null)

const loadingStats = ref(true)
const exporting    = ref(false)
const importing    = ref(false)
const lastBackupAt = ref<string | null>(null)

interface DbInfo {
  type: string
  status: string
  version: string
  lastMigration: string
}

const dbInfo = ref<DbInfo>({
  type:          'Loading…',
  status:        'Loading…',
  version:       '—',
  lastMigration: '—',
})

interface TableStat { table: string; count: number }
const tableStats = ref<TableStat[]>([])

const TABLES = [
  'users', 'roles', 'menus', 'role_permissions', 'user_sessions',
  'audit_logs', 'stores', 'products', 'product_categories',
  'stock_movements', 'orders', 'order_items', 'payments',
  'system_settings', 'sync_queue', 'sync_logs',
]

async function loadInfo() {
  loadingStats.value = true
  try {
    const isNative = platformDetector.isAndroid()
    dbInfo.value.type = isNative ? 'SQLite (Capacitor)' : 'IndexedDB (Browser)'

    const db = getDb()
    dbInfo.value.status  = db.isReady ? 'Ready' : 'Not Initialized'
    const version = await db.getVersion()
    dbInfo.value.version = String(version)
    dbInfo.value.lastMigration = version > 0 ? `v${version} applied` : 'None'

    // Count rows in each table
    const stats: TableStat[] = []
    for (const table of TABLES) {
      try {
        const rows = await db.query<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM ${table}`)
        stats.push({ table, count: Number(rows[0]?.cnt ?? 0) })
      } catch {
        stats.push({ table, count: -1 })
      }
    }
    tableStats.value = stats

    // Last backup time
    const service = getServiceSync<SettingsService>(TOKENS.SettingsService)
    const ts = await service.get('last_backup_at', '')
    lastBackupAt.value = ts ? new Date(ts).toLocaleString('id-ID') : null
  } catch (err) {
    toast.add({ severity: 'error', summary: 'Error', detail: 'Failed to load database info', life: 3000 })
    console.error(err)
  } finally {
    loadingStats.value = false
  }
}

async function handleExport() {
  exporting.value = true
  try {
    const db = getDb()
    const backup: Record<string, unknown[]> = {}
    for (const table of TABLES) {
      try {
        backup[table] = await db.query<Record<string, unknown>>(`SELECT * FROM ${table}`)
      } catch {
        backup[table] = []
      }
    }

    const json  = JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), tables: backup }, null, 2)
    const blob  = new Blob([json], { type: 'application/json' })
    const url   = URL.createObjectURL(blob)
    const a     = document.createElement('a')
    a.href      = url
    a.download  = `restaurant-pos-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)

    // Record last backup time
    const service = getServiceSync<SettingsService>(TOKENS.SettingsService)
    await service.set('last_backup_at', new Date().toISOString())
    lastBackupAt.value = new Date().toLocaleString('id-ID')

    toast.add({ severity: 'success', summary: 'Exported', detail: 'Backup file downloaded', life: 3000 })
  } catch (err) {
    toast.add({ severity: 'error', summary: 'Error', detail: 'Export failed', life: 3000 })
    console.error(err)
  } finally {
    exporting.value = false
  }
}

function triggerImport() {
  fileInput.value?.click()
}

async function handleImport(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return

  confirm.require({
    message: 'Importing will overwrite ALL current local data. This cannot be undone. Continue?',
    header:  'Confirm Import',
    icon:    'pi pi-exclamation-triangle',
    accept:  async () => {
      importing.value = true
      try {
        const text   = await file.text()
        const parsed = JSON.parse(text) as { version: number; tables: Record<string, Record<string, unknown>[]> }

        if (parsed.version !== 1) {
          throw new Error('Unsupported backup version')
        }

        const db = getDb()
        await db.transaction(async (tx) => {
          for (const table of TABLES) {
            await tx.execute(`DELETE FROM ${table}`)
            const rows = parsed.tables[table] ?? []
            for (const row of rows) {
              const cols = Object.keys(row)
              const vals = Object.values(row)
              const ph   = cols.map(() => '?').join(',')
              await tx.execute(
                `INSERT INTO ${table} (${cols.join(',')}) VALUES (${ph})`,
                vals,
              )
            }
          }
        })

        toast.add({ severity: 'success', summary: 'Imported', detail: 'Database restored from backup', life: 4000 })
        await loadInfo()
      } catch (err) {
        toast.add({ severity: 'error', summary: 'Import Failed', detail: String(err), life: 5000 })
        console.error(err)
      } finally {
        importing.value = false
        // Reset file input
        if (fileInput.value) fileInput.value.value = ''
      }
    },
  })
}

function confirmClearQueue() {
  confirm.require({
    message: 'Clear all pending and failed sync queue items? Synced records will be preserved.',
    header:  'Clear Sync Queue',
    icon:    'pi pi-exclamation-triangle',
    accept:  async () => {
      try {
        const db = getDb()
        await db.execute(`DELETE FROM sync_queue WHERE sync_status IN ('pending','failed','conflict')`)
        toast.add({ severity: 'success', summary: 'Queue Cleared', detail: 'Sync queue cleared', life: 3000 })
        await loadInfo()
      } catch (err) {
        toast.add({ severity: 'error', summary: 'Error', detail: String(err), life: 3000 })
      }
    },
  })
}

onMounted(loadInfo)
</script>

<style lang="scss" scoped>
.page {
  padding: $spacing-lg;
  max-width: 900px;
}

.db-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: $spacing-md;
  margin-bottom: $spacing-xl;
}

.db-card {
  background: $color-surface;
  border: 1px solid $color-border;
  border-radius: $radius-md;
  padding: $spacing-md;
  display: flex;
  align-items: center;
  gap: $spacing-md;

  &--ok { border-color: $color-success; }
  &--err { border-color: $color-danger; }

  &__icon {
    font-size: 1.5rem;
    color: $color-primary;
  }

  &__label {
    font-size: 0.75rem;
    color: $color-muted;
    margin: 0;
  }

  &__value {
    font-size: 0.95rem;
    font-weight: 600;
    color: $color-text;
    margin: 0;
  }
}

.settings-section {
  background: $color-surface;
  border: 1px solid $color-border;
  border-radius: $radius-md;
  padding: $spacing-lg;
  margin-bottom: $spacing-lg;

  &--danger {
    border-color: $color-danger;
  }

  &__title {
    font-size: 0.95rem;
    font-weight: 600;
    color: $color-text;
    margin: 0 0 $spacing-md;
    padding-bottom: $spacing-sm;
    border-bottom: 1px solid $color-border;
  }
}

.loading-row {
  display: flex;
  align-items: center;
  gap: $spacing-sm;
  color: $color-muted;
}

.table-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: $spacing-sm;
}

.table-stat {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: $color-bg;
  border: 1px solid $color-border;
  border-radius: $radius-sm;
  padding: 6px $spacing-sm;
  font-size: 0.85rem;

  &__name { color: $color-text; font-weight: 500; }
  &__count { color: $color-muted; }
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

.action-row {
  display: flex;
  gap: $spacing-sm;
  flex-wrap: wrap;
}

.backup-info {
  margin-top: $spacing-sm;
  font-size: 0.8rem;
  color: $color-success;
  display: flex;
  align-items: center;
  gap: 4px;
}
</style>
