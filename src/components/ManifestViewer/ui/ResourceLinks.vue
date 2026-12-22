<template>
  <ul v-if="links.length > 0" class="resource-links">
    <li v-for="link in links" :key="link.id">
      <a :href="link.id" target="_blank" rel="noopener">{{ link.label }}</a>
      <template v-if="link.format"> ({{ link.format }})</template>
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { ExternalLink } from '@/lib/DescriptiveProperties.ts'

interface Props {
  /** http(s) links only (see getDescriptiveProperties) */
  links: ExternalLink[]
}

defineProps<Props>()
</script>
