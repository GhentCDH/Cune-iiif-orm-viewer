<template>
  <div v-if="bodies.length > 0" class="annotation-popup" role="tooltip">
    <template v-for="(body, index) in bodies" :key="index">
      <div v-if="body.html" class="annotation-popup__body" v-html="sanitizeHtml(body.value)" />
      <div v-else class="annotation-popup__body">{{ body.value }}</div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { sanitizeHtml } from '@/lib/HtmlUtility.ts'
import type { TextualBodyText } from '@/lib/AnnotationBodyHelper.ts'

defineProps<{
  bodies: TextualBodyText[]
}>()
</script>

<style>
.annotation-popup {
  max-width: 20rem;
  padding: 0.375rem 0.625rem;
  border-radius: var(--p-border-radius-md, 6px);
  background: var(--p-content-background, var(--p-surface-0));
  color: var(--p-text-color);
  font-size: 0.875rem;
  line-height: 1.25rem;
  box-shadow:
    0 4px 6px -1px rgb(0 0 0 / 0.1),
    0 2px 4px -2px rgb(0 0 0 / 0.1);
  overflow-wrap: anywhere;

  .annotation-popup__body + .annotation-popup__body {
    margin-top: 0.25rem;
  }
}
</style>
