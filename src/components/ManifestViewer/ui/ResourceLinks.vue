<template>
  <ul v-if="links.length > 0" class="resource-links">
    <li v-for="link in links" :key="link.id">
      <a
        :href="link.id"
        target="_blank"
        rel="noopener"
        :download="download ? '' : undefined"
        :title="link.profile ? `Profile: ${link.profile}` : undefined"
        >{{ link.label }}</a
      >
      <template v-if="link.format"> ({{ link.format }})</template>
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { ExternalLink } from '@/lib/DescriptiveProperties.ts'

interface Props {
  /** http(s) links only (see getDescriptiveProperties) */
  links: ExternalLink[]
  /**
   * Add the `download` attribute. Browsers only honour it for same-origin files; other links
   * open in a new tab, from where the user can save them.
   */
  download?: boolean
}

withDefaults(defineProps<Props>(), { download: false })
</script>
