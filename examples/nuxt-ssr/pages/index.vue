<script setup lang="ts">
import type { GissenData } from 'gissen'
import { GissenEditor } from 'gissen'
import config from '../gissen.config'

// `deep: true` matters. Nuxt 4's useFetch returns a shallowRef by default,
// and the editor needs a deeply reactive document: with a shallow one the
// panel updates but the canvas keeps showing the old values.
const { data } = await useFetch<GissenData>('/api/page', { deep: true })

async function save(next: GissenData) {
  await $fetch('/api/page', { method: 'PUT', body: next })
}
</script>

<template>
  <GissenEditor v-if="data" v-model:data="data" :config="config" style="height: 100%;" @update:data="save" />
</template>
