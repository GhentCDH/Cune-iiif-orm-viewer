<template>
  <component :is="`h${level}`" class="viewer-section-title">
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
@reference "tailwindcss";

/* Unlayered and scoped on purpose: Tailwind utilities live in a CSS layer, so a host's unlayered
   heading rules (e.g. `h3 { font-weight: bold }`, `h2 { font-size: 1.75rem }`) would beat them.
   (0,2,0) beats those element rules and a host's own `.viewer-section-title`. Utility classes
   passed to the component can't override these properties. */
.viewer-panel .viewer-section-title {
  @apply text-base font-normal pb-1 mt-0 mb-2 border-b;
  border-color: var(--p-content-border-color);
}
</style>
