<script setup lang="ts">
// Its `children` slot only accepts `Card` and `Text`. There is no width
// field: in the editor a size set on this element would not reach the row,
// because the editor wraps it in a .gissen-node (see the Slots guide).
defineProps<{
  id: string
}>()
</script>

<template>
  <div class="column">
    <slot name="children" />
  </div>
</template>

<style scoped>
.column {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.column :deep(.gissen-slot) {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
