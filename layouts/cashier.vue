<template>
  <div class="cashier-shell">
    <slot />
    <Toast position="top-right" />
    <ConfirmDialog />
  </div>
</template>

<script setup lang="ts">
import Toast from 'primevue/toast'
import ConfirmDialog from 'primevue/confirmdialog'
defineOptions({ name: 'CashierLayout' })
</script>

<style lang="scss" scoped>
.cashier-shell {
  display: contents;
}
</style>
