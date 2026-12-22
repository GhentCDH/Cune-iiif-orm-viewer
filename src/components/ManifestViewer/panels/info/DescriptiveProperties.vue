<template>
  <div class="descriptive-properties">
    <div v-if="properties.summary.length > 0" class="descriptive-properties__summary mb-3">
      <div v-for="(value, index) in properties.summary" :key="index">
        <Values :values="[value]" />
      </div>
    </div>
    <PropertyList>
      <PropertyItem
        v-if="properties.requiredStatement"
        :label="properties.requiredStatement.label"
        :values="properties.requiredStatement.values"
      />
      <PropertyItem v-if="properties.rights" label="Rights">
        <a v-if="rightsHref" :href="rightsHref" target="_blank" class="break-all">{{
          properties.rights
        }}</a>
        <span v-else class="break-all">{{ properties.rights }}</span>
      </PropertyItem>
      <PropertyItem
        v-for="(entry, index) in properties.metadata"
        :key="`metadata-${index}`"
        :label="entry.label"
        :values="entry.values"
      />
      <PropertyItem v-if="properties.provider.length > 0" label="Provider">
        <div v-for="(agent, index) in properties.provider" :key="index" class="mb-1">
          <img
            v-if="agent.logo"
            :src="agent.logo"
            :alt="agent.label"
            class="max-h-12 w-auto max-w-full object-contain mb-1"
          />
          <div v-if="agent.label">{{ agent.label }}</div>
          <ResourceLinks :links="agent.homepage" />
        </div>
      </PropertyItem>
      <PropertyItem v-if="properties.homepage.length > 0" label="Homepage">
        <ResourceLinks :links="properties.homepage" />
      </PropertyItem>
    </PropertyList>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import {
  rightsLink,
  type DescriptiveProperties as Properties
} from '@/lib/DescriptiveProperties.ts'
import PropertyList from '@/components/ManifestViewer/ui/PropertyList.vue'
import PropertyItem from '@/components/ManifestViewer/ui/PropertyItem.vue'
import ResourceLinks from '@/components/ManifestViewer/ui/ResourceLinks.vue'
import Values from '@/components/ManifestViewer/ui/Values.vue'

interface Props {
  /** one resource's properties, from getDescriptiveProperties (the parent renders the label) */
  properties: Properties
}

const props = defineProps<Props>()

const rightsHref = computed(() => rightsLink(props.properties.rights))
</script>
