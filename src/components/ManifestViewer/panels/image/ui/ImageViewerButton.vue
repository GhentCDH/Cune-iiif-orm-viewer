<template>
  <Button
    severity="secondary"
    size="small"
    :icon="icon"
    :aria-label="ariaLabel"
    :title="title"
    :disabled="disabled"
    @click="emit('click', $event)"
  />
</template>

<script setup lang="ts">
import Button from 'primevue/button'

defineProps<{
  icon: string
  ariaLabel?: string
  title?: string
  disabled?: boolean
}>()

const emit = defineEmits<{
  click: [event: MouseEvent]
}>()
</script>
