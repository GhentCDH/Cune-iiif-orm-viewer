<template>
  <ImageViewerButton
    :icon="fullscreen ? 'pi pi-window-minimize' : 'pi pi-window-maximize'"
    :aria-label="title"
    :title="title"
    @click="emit('toggle')"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ImageViewerButton from '@/components/ManifestViewer/panels/image/ui/ImageViewerButton.vue'

// Presentational only: the panel owns the fullscreen state (useFullscreen), because this button
// sits inside the image viewer, which is rebuilt for every canvas.
const props = defineProps<{
  fullscreen: boolean
}>()

const emit = defineEmits<{
  toggle: []
}>()

const title = computed(() => (props.fullscreen ? 'Exit fullscreen' : 'Fullscreen'))
</script>
