<script setup lang="ts">
// Nested one level inside Columns. Its own `children` slot accepts `Card`
// or `Text` (not another `Columns` or `Column`): the allow list is set per
// slot, so each level of nesting can have its own rules.
//
// There is deliberately no width field. In the editor this component sits
// inside the editor's own .gissen-node wrapper, so a size it sets on itself
// does not reach the flex row it is part of. See "Matching the editor's
// wrappers" in the Slots guide.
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
/* flex: 1 shares the row equally in GissenRender, where this element is a
   direct child of Columns. In the editor the .gissen-node wrapper is that
   child, and Columns.vue gives the wrappers the same share. */
.column {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

/* Same reasoning as Columns.vue: give the editor's .gissen-slot wrapper this
   component's own layout, so the children stack the same way in both. */
.column :deep(.gissen-slot) {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
</style>
