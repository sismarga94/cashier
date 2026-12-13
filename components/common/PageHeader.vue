<template>
  <div class="page-header">
    <div class="page-header__left">
      <h1 class="page-header__title">{{ title }}</h1>
      <p v-if="subtitle" class="page-header__subtitle">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="page-header__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ title: string; subtitle?: string }>()
</script>

<style lang="scss" scoped>
.page-header {
  @include flex-between;
  gap: $space-4;
  flex-wrap: wrap;
  margin-bottom: $space-6;

  &__left { min-width: 0; }

  &__title {
    font-size: $text-2xl;
    font-weight: $font-bold;
    color: $color-text;
    margin: 0;
  }

  &__subtitle {
    font-size: $text-sm;
    color: $color-text-secondary;
    margin-top: $space-1;
  }

  &__actions {
    @include flex-start;
    gap: $space-3;
    flex-shrink: 0;
    flex-wrap: wrap;
  }
}
</style>
