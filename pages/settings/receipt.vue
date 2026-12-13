<template>
  <div class="page">
    <PageHeader
      title="Receipt Settings"
      subtitle="Configure receipt printer and layout"
      icon="pi pi-print"
    />

    <form class="settings-form" @submit.prevent="handleSave">
      <!-- Printer Configuration -->
      <section class="settings-section">
        <h2 class="settings-section__title">Printer Configuration</h2>
        <div class="form-grid">
          <div class="form-field">
            <label for="printer_width" class="form-label">Printer Paper Width</label>
            <Select
              id="printer_width"
              v-model="form.printer_width"
              :options="widthOptions"
              option-label="label"
              option-value="value"
              class="form-control"
            />
          </div>
          <div class="form-field">
            <label for="printer_connection" class="form-label">Connection Type</label>
            <Select
              id="printer_connection"
              v-model="form.printer_connection"
              :options="connectionOptions"
              option-label="label"
              option-value="value"
              class="form-control"
            />
          </div>
          <div class="form-field form-field--full">
            <label for="printer_address" class="form-label">Printer Address / Device ID</label>
            <InputText
              id="printer_address"
              v-model="form.printer_address"
              class="form-control"
              placeholder="e.g. 00:11:22:AA:BB:CC (Bluetooth) or 192.168.1.100 (Network)"
            />
            <small class="form-hint">
              Bluetooth: MAC address. USB: auto-detected. Network: IP address[:port].
            </small>
          </div>
        </div>
      </section>

      <!-- Receipt Layout -->
      <section class="settings-section">
        <h2 class="settings-section__title">Receipt Layout</h2>
        <div class="form-grid">
          <div class="form-field">
            <label class="form-label">Show Logo</label>
            <div class="toggle-row">
              <ToggleSwitch v-model="form.receipt_show_logo" />
              <span class="toggle-label">{{ form.receipt_show_logo ? 'Yes' : 'No' }}</span>
            </div>
          </div>
          <div class="form-field">
            <label class="form-label">Show Tax Detail</label>
            <div class="toggle-row">
              <ToggleSwitch v-model="form.receipt_show_tax" />
              <span class="toggle-label">{{ form.receipt_show_tax ? 'Yes' : 'No' }}</span>
            </div>
          </div>
          <div class="form-field">
            <label class="form-label">Show Service Charge Detail</label>
            <div class="toggle-row">
              <ToggleSwitch v-model="form.receipt_show_service" />
              <span class="toggle-label">{{ form.receipt_show_service ? 'Yes' : 'No' }}</span>
            </div>
          </div>
          <div class="form-field">
            <label class="form-label">Auto-print After Payment</label>
            <div class="toggle-row">
              <ToggleSwitch v-model="form.receipt_auto_print" />
              <span class="toggle-label">{{ form.receipt_auto_print ? 'Yes' : 'No' }}</span>
            </div>
          </div>
          <div class="form-field form-field--full">
            <label for="receipt_header" class="form-label">Receipt Header (optional)</label>
            <Textarea
              id="receipt_header"
              v-model="form.receipt_header"
              class="form-control"
              rows="2"
              placeholder="Additional header text printed above restaurant name"
            />
          </div>
          <div class="form-field form-field--full">
            <label for="receipt_footer" class="form-label">Receipt Footer Message</label>
            <Textarea
              id="receipt_footer"
              v-model="form.receipt_footer"
              class="form-control"
              rows="3"
              placeholder="Thank you for dining with us!"
            />
          </div>
        </div>
      </section>

      <div class="settings-actions">
        <Button label="Save Settings" icon="pi pi-check" type="submit" :loading="saving" />
        <Button label="Reset" icon="pi pi-refresh" severity="secondary" type="button" @click="loadSettings" />
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import Select from 'primevue/select'
import ToggleSwitch from 'primevue/toggleswitch'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import PageHeader from '~/components/common/PageHeader.vue'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { SettingsService } from '~/application/services/SettingsService'

defineOptions({ name: 'SettingsReceiptPage' })

const toast   = useToast()
const saving  = ref(false)

const form = ref({
  printer_width:        '80',
  printer_connection:   'browser',
  printer_address:      '',
  receipt_show_logo:    false,
  receipt_show_tax:     true,
  receipt_show_service: true,
  receipt_auto_print:   false,
  receipt_header:       '',
  receipt_footer:       'Thank you for dining with us!',
})

const widthOptions = [
  { label: '58mm (small thermal)', value: '58' },
  { label: '80mm (standard thermal)', value: '80' },
]

const connectionOptions = [
  { label: 'Browser Print (no printer required)', value: 'browser' },
  { label: 'Bluetooth', value: 'bluetooth' },
  { label: 'USB', value: 'usb' },
  { label: 'Network (TCP/IP)', value: 'network' },
]

async function loadSettings() {
  try {
    const service = getServiceSync<SettingsService>(TOKENS.SettingsService)
    form.value.printer_width        = await service.get('printer_width', '80')
    form.value.printer_connection   = await service.get('printer_connection', 'browser')
    form.value.printer_address      = await service.get('printer_address', '')
    form.value.receipt_show_logo    = await service.getBoolean('receipt_show_logo', false)
    form.value.receipt_show_tax     = await service.getBoolean('receipt_show_tax', true)
    form.value.receipt_show_service = await service.getBoolean('receipt_show_service', true)
    form.value.receipt_auto_print   = await service.getBoolean('receipt_auto_print', false)
    form.value.receipt_header       = await service.get('receipt_header', '')
    form.value.receipt_footer       = await service.get('receipt_footer', 'Thank you for dining with us!')
  } catch (err) {
    console.error('Failed to load receipt settings:', err)
  }
}

async function handleSave() {
  saving.value = true
  try {
    const service = getServiceSync<SettingsService>(TOKENS.SettingsService)
    await service.setMany({
      printer_width:        form.value.printer_width,
      printer_connection:   form.value.printer_connection,
      printer_address:      form.value.printer_address,
      receipt_show_logo:    String(form.value.receipt_show_logo),
      receipt_show_tax:     String(form.value.receipt_show_tax),
      receipt_show_service: String(form.value.receipt_show_service),
      receipt_auto_print:   String(form.value.receipt_auto_print),
      receipt_header:       form.value.receipt_header,
      receipt_footer:       form.value.receipt_footer,
    })
    toast.add({ severity: 'success', summary: 'Saved', detail: 'Receipt settings saved', life: 3000 })
  } catch (err) {
    toast.add({ severity: 'error', summary: 'Error', detail: 'Failed to save settings', life: 3000 })
    console.error(err)
  } finally {
    saving.value = false
  }
}

onMounted(loadSettings)
</script>

<style lang="scss" scoped>
.page { padding: $spacing-lg; max-width: 800px; }
.settings-form { display: flex; flex-direction: column; gap: $spacing-xl; }

.settings-section {
  background: $color-surface;
  border: 1px solid $color-border;
  border-radius: $radius-md;
  padding: $spacing-lg;

  &__title {
    font-size: 0.95rem;
    font-weight: 600;
    color: $color-text;
    margin: 0 0 $spacing-md;
    padding-bottom: $spacing-sm;
    border-bottom: 1px solid $color-border;
  }
}

.form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: $spacing-md; }
.form-field { display: flex; flex-direction: column; gap: 6px; &--full { grid-column: 1 / -1; } }
.form-label { font-size: 0.85rem; font-weight: 500; color: $color-text; }
.form-control { width: 100%; }
.form-hint { color: $color-muted; font-size: 0.78rem; }

.toggle-row { display: flex; align-items: center; gap: $spacing-sm; padding-top: 4px; }
.toggle-label { font-size: 0.875rem; color: $color-text; }

.settings-actions { display: flex; gap: $spacing-sm; }
</style>
