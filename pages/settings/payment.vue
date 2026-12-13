<template>
  <div class="page">
    <PageHeader
      title="Payment Methods"
      subtitle="Configure QRIS and payment options"
      icon="pi pi-wallet"
    />

    <form class="settings-form" @submit.prevent="handleSave">
      <!-- QRIS Configuration -->
      <section class="settings-section">
        <h2 class="settings-section__title">
          <i class="pi pi-qrcode" /> QRIS Configuration
        </h2>
        <p class="section-note">
          <i class="pi pi-info-circle" />
          QRIS (Quick Response Code Indonesian Standard) allows customers to pay by scanning
          a QR code. Configure your merchant QRIS string below.
        </p>
        <div class="form-grid">
          <div class="form-field form-field--full">
            <label for="qris_string" class="form-label">Static QRIS String</label>
            <Textarea
              id="qris_string"
              v-model="form.qris_string"
              class="form-control"
              rows="4"
              placeholder="Paste your QRIS string from your bank / payment provider here"
            />
            <small class="form-hint">
              Obtain this from your bank or QRIS provider. Leave empty to disable QRIS payment.
            </small>
          </div>
          <div class="form-field">
            <label for="qris_merchant_name" class="form-label">Merchant Name</label>
            <InputText
              id="qris_merchant_name"
              v-model="form.qris_merchant_name"
              class="form-control"
              placeholder="My Restaurant"
            />
          </div>
          <div class="form-field">
            <label for="qris_nmid" class="form-label">NMID (optional)</label>
            <InputText
              id="qris_nmid"
              v-model="form.qris_nmid"
              class="form-control"
              placeholder="National Merchant ID"
            />
          </div>

          <!-- QR Preview -->
          <div v-if="form.qris_string" class="qr-preview">
            <p class="form-label">QR Code Preview</p>
            <canvas ref="qrCanvas" class="qr-canvas" />
          </div>
        </div>
      </section>

      <!-- Cash Settings -->
      <section class="settings-section">
        <h2 class="settings-section__title">
          <i class="pi pi-money-bill" /> Cash Settings
        </h2>
        <div class="form-grid">
          <div class="form-field">
            <label class="form-label">Enable Cash Payment</label>
            <div class="toggle-row">
              <ToggleSwitch v-model="form.cash_enabled" />
              <span class="toggle-label">{{ form.cash_enabled ? 'Enabled' : 'Disabled' }}</span>
            </div>
          </div>
          <div class="form-field">
            <label class="form-label">Show Quick Amount Buttons</label>
            <div class="toggle-row">
              <ToggleSwitch v-model="form.cash_quick_amounts" />
              <span class="toggle-label">{{ form.cash_quick_amounts ? 'Yes' : 'No' }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Future payment methods note -->
      <section class="settings-section settings-section--info">
        <h2 class="settings-section__title">
          <i class="pi pi-info-circle" /> EDC &amp; Bank Transfer
        </h2>
        <p class="section-note section-note--neutral">
          EDC (debit/credit card) and bank transfer payment methods require
          integration with a supported hardware terminal or payment provider SDK.
          These are defined as adapter interfaces in the application and can be
          enabled by installing the appropriate Capacitor plugin for your
          EDC terminal brand (e.g. Verifone, Ingenico).
        </p>
        <ul class="feature-list">
          <li>EDC Debit &amp; Credit — interface: <code>IEdcPaymentAdapter</code></li>
          <li>Bank Transfer / Virtual Account — interface: <code>ITransferPaymentAdapter</code></li>
          <li>Dynamic QRIS (Midtrans, Xendit, etc.) — interface: <code>IQrisPaymentAdapter</code></li>
        </ul>
      </section>

      <div class="settings-actions">
        <Button label="Save Settings" icon="pi pi-check" type="submit" :loading="saving" />
        <Button label="Reset" icon="pi pi-refresh" severity="secondary" type="button" @click="loadSettings" />
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, nextTick } from 'vue'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import ToggleSwitch from 'primevue/toggleswitch'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import PageHeader from '~/components/common/PageHeader.vue'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { SettingsService } from '~/application/services/SettingsService'

defineOptions({ name: 'SettingsPaymentPage' })

const toast  = useToast()
const saving = ref(false)
const qrCanvas = ref<HTMLCanvasElement | null>(null)

const form = ref({
  qris_string:        '',
  qris_merchant_name: '',
  qris_nmid:          '',
  cash_enabled:       true,
  cash_quick_amounts: true,
})

async function loadSettings() {
  try {
    const service = getServiceSync<SettingsService>(TOKENS.SettingsService)
    form.value.qris_string        = await service.get('qris_string', '')
    form.value.qris_merchant_name = await service.get('qris_merchant_name', '')
    form.value.qris_nmid          = await service.get('qris_nmid', '')
    form.value.cash_enabled       = await service.getBoolean('cash_enabled', true)
    form.value.cash_quick_amounts = await service.getBoolean('cash_quick_amounts', true)
    await nextTick()
    renderQr()
  } catch (err) {
    console.error('Failed to load payment settings:', err)
  }
}

async function handleSave() {
  saving.value = true
  try {
    const service = getServiceSync<SettingsService>(TOKENS.SettingsService)
    await service.setMany({
      qris_string:        form.value.qris_string,
      qris_merchant_name: form.value.qris_merchant_name,
      qris_nmid:          form.value.qris_nmid,
      cash_enabled:       String(form.value.cash_enabled),
      cash_quick_amounts: String(form.value.cash_quick_amounts),
    })
    toast.add({ severity: 'success', summary: 'Saved', detail: 'Payment settings saved', life: 3000 })
  } catch (err) {
    toast.add({ severity: 'error', summary: 'Error', detail: 'Failed to save settings', life: 3000 })
    console.error(err)
  } finally {
    saving.value = false
  }
}

// Render a simple QR preview using the browser's native Canvas API
// and the qrcode-generator library which ships as a plain ES module.
async function renderQr() {
  if (!qrCanvas.value || !form.value.qris_string) return
  try {
    // Dynamically import qrcode-generator to avoid server-side issues
    const qrcode = await import('qrcode')
    await qrcode.toCanvas(qrCanvas.value, form.value.qris_string, {
      width: 200, margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
    })
  } catch {
    // qrcode package not available — clear canvas
    const ctx = qrCanvas.value.getContext('2d')
    if (ctx) {
      ctx.clearRect(0, 0, qrCanvas.value.width, qrCanvas.value.height)
      ctx.fillStyle = '#f3f4f6'
      ctx.fillRect(0, 0, 200, 200)
      ctx.fillStyle = '#6b7280'
      ctx.font = '12px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('QR preview unavailable', 100, 100)
      ctx.fillText('(install qrcode package)', 100, 116)
    }
  }
}

watch(() => form.value.qris_string, async () => {
  await nextTick()
  renderQr()
})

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

  &--info { border-color: $color-primary; }

  &__title {
    font-size: 0.95rem;
    font-weight: 600;
    color: $color-text;
    margin: 0 0 $spacing-md;
    padding-bottom: $spacing-sm;
    border-bottom: 1px solid $color-border;
    display: flex;
    align-items: center;
    gap: $spacing-sm;
  }
}

.form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: $spacing-md; }
.form-field { display: flex; flex-direction: column; gap: 6px; &--full { grid-column: 1 / -1; } }
.form-label { font-size: 0.85rem; font-weight: 500; color: $color-text; }
.form-control { width: 100%; }
.form-hint { color: $color-muted; font-size: 0.78rem; }

.toggle-row { display: flex; align-items: center; gap: $spacing-sm; padding-top: 4px; }
.toggle-label { font-size: 0.875rem; color: $color-text; }

.qr-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: $spacing-sm;
  padding: $spacing-md;
  background: white;
  border: 1px solid $color-border;
  border-radius: $radius-sm;
}

.qr-canvas {
  max-width: 200px;
  max-height: 200px;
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

  &--neutral {
    background: $color-bg;
    border-color: $color-border;
  }
}

.feature-list {
  margin: $spacing-sm 0 0 $spacing-md;
  font-size: 0.85rem;
  color: $color-text;
  line-height: 2;

  code {
    background: $color-bg;
    border: 1px solid $color-border;
    border-radius: 4px;
    padding: 1px 5px;
    font-size: 0.8rem;
    font-family: monospace;
  }
}

.settings-actions { display: flex; gap: $spacing-sm; }
</style>
