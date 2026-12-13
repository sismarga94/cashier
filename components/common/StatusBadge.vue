<template>
  <span class="status-badge" :class="`status-badge--${variant}`">
    <span v-if="dot" class="status-badge__dot" aria-hidden="true" />
    <slot>{{ label }}</slot>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  value: string
  dot?: boolean
  label?: string
}>()

const variant = computed(() => {
  switch (props.value) {
    case 'active':
    case 'paid':
    case 'completed':
    case 'synced':
    case 'success':
      return 'success'
    case 'inactive':
    case 'cancelled':
    case 'failed':
    case 'voided':
      return 'danger'
    case 'pending':
    case 'processing':
    case 'syncing':
      return 'warning'
    case 'draft':
    case 'unpaid':
    case 'conflict':
      return 'info'
    default:
      return 'default'
  }
})
</script>

<style lang="scss" scoped>
.status-badge {
  display: inline-flex;
  align-items: center;
  gap: $space-2;
  padding: 2px $space-3;
  border-radius: $radius-full;
  font-size: $text-xs;
  font-weight: $font-semibold;
  line-height: 1.6;
  white-space: nowrap;

  &--success {
    background: rgb(34 197 94 / 12%);
    color: #15803d;
  }
  &--danger {
    background: rgb(239 68 68 / 12%);
    color: #dc2626;
  }
  &--warning {
    background: rgb(245 158 11 / 15%);
    color: #b45309;
  }
  &--info {
    background: rgb(79 110 247 / 12%);
    color: $color-primary-dark;
  }
  &--default {
    background: $color-surface-raised;
    color: $color-text-secondary;
  }

  &__dot {
    width: 6px;
    height: 6px;
    border-radius: $radius-full;
    background: currentcolor;
    flex-shrink: 0;
  }
}
</style>
