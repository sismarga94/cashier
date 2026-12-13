<template>
  <div class="page">
    <PageHeader
      title="General Settings"
      subtitle="Application and restaurant configuration"
      icon="pi pi-cog"
    />

    <div v-if="loading" class="settings-loading">
      <i class="pi pi-spin pi-spinner" />
      Loading settings…
    </div>

    <form v-else class="settings-form" @submit.prevent="handleSave">
      <!-- Restaurant Information -->
      <section class="settings-section">
        <h2 class="settings-section__title">Restaurant Information</h2>
        <div class="form-grid">
          <div class="form-field">
            <label for="app_name" class="form-label">Application Name</label>
            <InputText
              id="app_name"
              v-model="form.app_name"
              class="form-control"
              placeholder="Restaurant POS"
            />
          </div>
          <div class="form-field">
            <label for="restaurant_name" class="form-label">Restaurant Name <span class="required">*</span></label>
            <InputText
              id="restaurant_name"
              v-model="form.restaurant_name"
              class="form-control"
              placeholder="My Restaurant"
              required
            />
            <small v-if="errors.restaurant_name" class="form-error">{{ errors.restaurant_name }}</small>
          </div>
          <div class="form-field form-field--full">
            <label for="restaurant_address" class="form-label">Restaurant Address</label>
            <Textarea
              id="restaurant_address"
              v-model="form.restaurant_address"
              class="form-control"
              rows="2"
              placeholder="Jl. Contoh No. 1, Jakarta"
            />
          </div>
          <div class="form-field">
            <label for="restaurant_phone" class="form-label">Phone Number</label>
            <InputText
              id="restaurant_phone"
              v-model="form.restaurant_phone"
              class="form-control"
              placeholder="+62 21 1234567"
            />
          </div>
          <div class="form-field">
            <label for="restaurant_email" class="form-label">Email</label>
            <InputText
              id="restaurant_email"
              v-model="form.restaurant_email"
              class="form-control"
              placeholder="info@restaurant.com"
            />
          </div>
        </div>
      </section>

      <!-- Regional Settings -->
      <section class="settings-section">
        <h2 class="settings-section__title">Regional Settings</h2>
        <div class="form-grid">
          <div class="form-field">
            <label for="currency" class="form-label">Currency</label>
            <Select
              id="currency"
              v-model="form.currency"
              :options="currencyOptions"
              option-label="label"
              option-value="value"
              class="form-control"
            />
          </div>
          <div class="form-field">
            <label for="timezone" class="form-label">Timezone</label>
            <Select
              id="timezone"
              v-model="form.timezone"
              :options="timezoneOptions"
              option-label="label"
              option-value="value"
              class="form-control"
            />
          </div>
        </div>
      </section>

      <!-- Tax & Charges -->
      <section class="settings-section">
        <h2 class="settings-section__title">Tax &amp; Charges</h2>
        <div class="form-grid">
          <div class="form-field">
            <label for="tax_percent" class="form-label">Tax Percentage (%)</label>
            <InputNumber
              id="tax_percent"
              v-model="taxPercent"
              class="form-control"
              :min="0"
              :max="100"
              :max-fraction-digits="2"
              suffix="%"
              placeholder="11"
            />
            <small class="form-hint">Set to 0 to disable tax.</small>
          </div>
          <div class="form-field">
            <label for="service_charge_percent" class="form-label">Service Charge (%)</label>
            <InputNumber
              id="service_charge_percent"
              v-model="serviceChargePercent"
              class="form-control"
              :min="0"
              :max="100"
              :max-fraction-digits="2"
              suffix="%"
              placeholder="5"
            />
            <small class="form-hint">Set to 0 to disable service charge.</small>
          </div>
        </div>
      </section>

      <!-- Receipt Footer -->
      <section class="settings-section">
        <h2 class="settings-section__title">Receipt</h2>
        <div class="form-grid">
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
        <Button
          label="Save Settings"
          icon="pi pi-check"
          type="submit"
          :loading="saving"
        />
        <Button
          label="Reset"
          icon="pi pi-refresh"
          severity="secondary"
          type="button"
          @click="loadSettings"
        />
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import InputText from 'primevue/inputtext'
import InputNumber from 'primevue/inputnumber'
import Textarea from 'primevue/textarea'
import Select from 'primevue/select'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import PageHeader from '~/components/common/PageHeader.vue'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { SettingsService } from '~/application/services/SettingsService'

defineOptions({ name: 'SettingsGeneralPage' })

const toast = useToast()

const loading  = ref(true)
const saving   = ref(false)
const errors   = ref<Record<string, string>>({})

const taxPercent          = ref<number | null>(null)
const serviceChargePercent = ref<number | null>(null)

const form = ref({
  app_name:                'Restaurant POS',
  restaurant_name:         'My Restaurant',
  restaurant_address:      '',
  restaurant_phone:        '',
  restaurant_email:        '',
  currency:                'IDR',
  timezone:                'Asia/Jakarta',
  receipt_footer:          'Thank you for dining with us!',
})

const currencyOptions = [
  { label: 'IDR — Indonesian Rupiah', value: 'IDR' },
  { label: 'USD — US Dollar', value: 'USD' },
  { label: 'SGD — Singapore Dollar', value: 'SGD' },
  { label: 'MYR — Malaysian Ringgit', value: 'MYR' },
]

const timezoneOptions = [
  { label: 'Asia/Jakarta (WIB)', value: 'Asia/Jakarta' },
  { label: 'Asia/Makassar (WITA)', value: 'Asia/Makassar' },
  { label: 'Asia/Jayapura (WIT)', value: 'Asia/Jayapura' },
  { label: 'Asia/Singapore', value: 'Asia/Singapore' },
  { label: 'UTC', value: 'UTC' },
]

async function loadSettings() {
  loading.value = true
  try {
    const service = getServiceSync<SettingsService>(TOKENS.SettingsService)
    form.value.app_name            = await service.get('app_name', 'Restaurant POS')
    form.value.restaurant_name     = await service.get('restaurant_name', 'My Restaurant')
    form.value.restaurant_address  = await service.get('restaurant_address', '')
    form.value.restaurant_phone    = await service.get('restaurant_phone', '')
    form.value.restaurant_email    = await service.get('restaurant_email', '')
    form.value.currency            = await service.get('currency', 'IDR')
    form.value.timezone            = await service.get('timezone', 'Asia/Jakarta')
    form.value.receipt_footer      = await service.get('receipt_footer', 'Thank you for dining with us!')
    taxPercent.value          = Number(await service.get('tax_percent', '11'))
    serviceChargePercent.value = Number(await service.get('service_charge_percent', '5'))
  } catch (err) {
    toast.add({ severity: 'error', summary: 'Error', detail: 'Failed to load settings', life: 3000 })
    console.error(err)
  } finally {
    loading.value = false
  }
}

async function handleSave() {
  errors.value = {}
  if (!form.value.restaurant_name.trim()) {
    errors.value.restaurant_name = 'Restaurant name is required.'
    return
  }

  saving.value = true
  try {
    const service = getServiceSync<SettingsService>(TOKENS.SettingsService)
    await service.setMany({
      ...form.value,
      tax_percent:              String(taxPercent.value ?? 0),
      service_charge_percent:   String(serviceChargePercent.value ?? 0),
    })
    toast.add({ severity: 'success', summary: 'Saved', detail: 'Settings saved successfully', life: 3000 })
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
.page {
  padding: $spacing-lg;
  max-width: 800px;
}

.settings-loading {
  display: flex;
  align-items: center;
  gap: $spacing-sm;
  color: $color-muted;
  padding: $spacing-xl;
}

.settings-form {
  display: flex;
  flex-direction: column;
  gap: $spacing-xl;
}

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

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: $spacing-md;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 6px;

  &--full {
    grid-column: 1 / -1;
  }
}

.form-label {
  font-size: 0.85rem;
  font-weight: 500;
  color: $color-text;

  .required { color: $color-danger; }
}

.form-control {
  width: 100%;
}

.form-hint {
  color: $color-muted;
  font-size: 0.78rem;
}

.form-error {
  color: $color-danger;
  font-size: 0.78rem;
}

.settings-actions {
  display: flex;
  gap: $spacing-sm;
}
</style>
