<template>
  <component
    :is="`h${level}`"
    class="section-title text-base border-b border-[var(--p-content-border-color)] pb-1 mb-2"
  >
    <slot></slot>
  </component>
</template>

<script setup lang="ts">
interface Props {
  /** heading level: 2 when the section sits right under the panel, 3 under a panel heading */
  level?: 2 | 3
}

withDefaults(defineProps<Props>(), { level: 2 })
</script>

<style>
/* Unlayered on purpose: Tailwind's font-normal lives in a CSS layer, so a host's unlayered
   `h3 { font-weight: bold }` would win over it. A class selector beats that element rule. */
.section-title {
  font-weight: 400;
}
</style>
