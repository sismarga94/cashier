<template>
  <div class="empty-state">
    <div class="empty-state__icon" aria-hidden="true">
      <i :class="icon" />
    </div>
    <h3 class="empty-state__title">{{ title }}</h3>
    <p v-if="description" class="empty-state__desc">{{ description }}</p>
    <slot />
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  icon?: string
  title?: string
  description?: string
}>(), {
  icon: 'pi pi-inbox',
  title: 'No data found',
  description: '',
})
</script>

<style lang="scss" scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: $space-16 $space-6;
  text-align: center;
  gap: $space-3;

  &__icon {
    width: 64px;
    height: 64px;
    border-radius: $radius-full;
    background: $color-surface-raised;
    @include flex-center;
    font-size: 28px;
    color: $color-text-muted;
    margin-bottom: $space-2;
  }

  &__title {
    font-size: $text-lg;
    font-weight: $font-semibold;
    color: $color-text;
    margin: 0;
  }

  &__desc {
    font-size: $text-sm;
    color: $color-text-secondary;
    max-width: 360px;
    line-height: $line-height-base;
  }
}
</style>
