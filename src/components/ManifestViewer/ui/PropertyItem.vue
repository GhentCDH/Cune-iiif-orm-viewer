<template>
  <div class="property-item mb-2">
    <dt class="property-item__label">
      <Label>{{ label }}</Label>
    </dt>
    <dd class="property-item__value">
      <template v-if="values">
        <div v-for="(value, index) in values" :key="index">
          <Values :values="[value]" />
        </div>
      </template>
      <slot v-else></slot>
    </dd>
  </div>
</template>

<script setup lang="ts">
import Label from '@/components/ManifestViewer/ui/Label.vue'
import Values from '@/components/ManifestViewer/ui/Values.vue'

interface Props {
  label: string
  /** IIIF values: plain text or IIIF HTML (sanitized by Values). Without values, the slot is shown. */
  values?: string[]
}

defineProps<Props>()
</script>
