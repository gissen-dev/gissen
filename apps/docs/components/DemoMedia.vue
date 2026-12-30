<script setup lang="ts">
import { useData, withBase } from 'vitepress'
import { onMounted, ref } from 'vue'

// A short, silent clip when its file exists at build time (see
// scripts/demo-video/README.md for how files get there), and the fallback
// below when it does not. Which files exist is decided in
// .vitepress/config.ts, so adding a video needs no code change.
const props = defineProps<{
  kind: 'editor' | 'agent'
}>()

const { theme } = useData()
const media = theme.value.demoVideos?.[props.kind]

const video = ref<HTMLVideoElement | null>(null)
const reducedMotion = ref(false)
// Started here, not with an autoplay attribute: the attribute is in the
// server-rendered HTML before reduced motion can be checked, and after
// hydration the browser does not start the video anyway.
onMounted(() => {
  reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!reducedMotion.value)
    video.value?.play().catch(() => {})
})
</script>

<template>
  <figure v-if="media" class="demo-media">
    <!-- Muted so it may start without a click; with reduced motion it waits for one. -->
    <video
      ref="video"
      :controls="reducedMotion"
      muted
      loop
      playsinline
      preload="metadata"
      :poster="media.poster ? withBase(media.poster) : undefined"
    >
      <source :src="withBase(media.mp4)" type="video/mp4">
    </video>
  </figure>
  <figure v-else-if="kind === 'editor'" class="demo-media">
    <a :href="withBase('/playground')">
      <img
        :src="withBase('/demo/editor-screenshot.png')"
        alt="The Gissen editor with a sidebar of components, a canvas showing a page, and a properties panel. Open the playground to try it."
        width="1166"
        height="640"
        loading="lazy"
      >
    </a>
  </figure>
</template>

<style scoped>
.demo-media {
  margin: 24px auto;
  max-width: 960px;
}

.demo-media video,
.demo-media img {
  display: block;
  width: 100%;
  height: auto;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}
</style>
