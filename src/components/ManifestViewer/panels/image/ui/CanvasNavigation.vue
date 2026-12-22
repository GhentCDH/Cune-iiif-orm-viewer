<template>
  <ImageViewerButton
    ref="previousButton"
    icon="pi pi-chevron-left"
    :aria-label="previousTitle"
    :title="previousTitle"
    :disabled="!hasPrevious"
    @click="emit('previous')"
  />
  <ImageViewerButton
    ref="nextButton"
    icon="pi pi-chevron-right"
    :aria-label="nextTitle"
    :title="nextTitle"
    :disabled="!hasNext"
    @click="emit('next')"
  />
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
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

const previousButton = useTemplateRef<InstanceType<typeof ImageViewerButton>>('previousButton')
const nextButton = useTemplateRef<InstanceType<typeof ImageViewerButton>>('nextButton')

// Focuses the button for a direction, or the other one when that one is disabled (an end was
// reached). Used to keep keyboard focus after the image viewer is rebuilt for a new canvas.
const focus = (direction: 'previous' | 'next') => {
  const useNext = direction === 'next' ? props.hasNext : !props.hasPrevious
  const button = useNext ? nextButton.value : previousButton.value
  ;(button?.$el as HTMLElement | undefined)?.focus()
}

defineExpose({ focus })
</script>
