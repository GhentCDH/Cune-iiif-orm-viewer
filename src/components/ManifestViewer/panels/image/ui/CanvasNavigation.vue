<template>
  <ImageViewerButton
    icon="pi pi-chevron-left"
    :aria-label="previousTitle"
    :title="previousTitle"
    :disabled="!hasPrevious"
    @click="emit('previous')"
  />
  <ImageViewerButton
    icon="pi pi-chevron-right"
    :aria-label="nextTitle"
    :title="nextTitle"
    :disabled="!hasNext"
    @click="emit('next')"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ImageViewerButton from '@/components/ManifestViewer/panels/image/ui/ImageViewerButton.vue'

const props = defineProps<{
  hasPrevious: boolean
  hasNext: boolean
  previousLabel?: string
  nextLabel?: string
}>()

const emit = defineEmits<{
  previous: []
  next: []
}>()

const previousTitle = computed(() =>
  props.previousLabel ? `Previous: ${props.previousLabel}` : 'Previous canvas'
)
const nextTitle = computed(() => (props.nextLabel ? `Next: ${props.nextLabel}` : 'Next canvas'))
</script>
