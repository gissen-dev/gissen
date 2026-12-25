<script setup lang="ts">
// Top-level layout component. Its `columns` slot only accepts `Column`
// (the config's `allow` list), so this is always a row of columns, never a
// stray card or text block placed directly here.
defineProps<{
  id: string
}>()
</script>

<template>
  <div class="columns">
    <slot name="columns" />
  </div>
</template>

<style scoped>
.columns {
  display: flex;
  gap: 24px;
  padding: 24px;
  align-items: flex-start;
}

/* In the editor, the named slot's direct child is the editor's own
   .gissen-slot wrapper, and each Column sits inside a .gissen-node. Give
   those wrappers the row layout and an equal share each, so the editor lays
   the columns out as GissenRender does. This only works for sizes every
   child shares: a size one child sets on itself cannot reach the row
   through its wrapper (see the Slots guide). */
.columns :deep(.gissen-slot) {
  display: flex;
  gap: 24px;
  width: 100%;
}
.columns :deep(.gissen-slot > .gissen-node) {
  flex: 1;
  min-width: 0;
}
</style>
