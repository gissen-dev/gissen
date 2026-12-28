<script setup lang="ts">
defineProps<{
  id: string
  title?: string
  subtitle?: string
}>()
</script>

<template>
  <section>
    <h1>{{ title }}</h1>
    <p>{{ subtitle }}</p>
  </section>
</template>
