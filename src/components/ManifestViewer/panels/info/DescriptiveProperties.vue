<template>
  <div class="descriptive-properties">
    <div v-if="properties.summary.length > 0" class="descriptive-properties__summary mb-3">
      <div v-for="(value, index) in properties.summary" :key="index">
        <Values :values="[value]" />
      </div>
    </div>
    <!-- grouped: a titled section per group; flat: the same items without titles -->
    <component
      :is="grouped ? 'section' : 'div'"
      v-for="group in visibleGroups()"
      :key="group.id"
      class="descriptive-properties__group"
      :class="{ 'mt-4': grouped }"
    >
      <SectionTitle v-if="grouped" :level="3">{{ group.title }}</SectionTitle>
      <PropertyList>
        <template v-if="group.id === 'attribution'">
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
        </template>
        <template v-else-if="group.id === 'metadata'">
          <PropertyItem
            v-for="(entry, index) in properties.metadata"
            :key="`metadata-${index}`"
            :label="entry.label"
            :values="entry.values"
          />
        </template>
        <PropertyItem v-else-if="properties.homepage.length > 0" label="Homepage">
          <ResourceLinks :links="properties.homepage" />
        </PropertyItem>
      </PropertyList>
      <slot v-if="group.id === 'links'" name="links"></slot>
    </component>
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
import SectionTitle from '@/components/ManifestViewer/ui/SectionTitle.vue'
import Values from '@/components/ManifestViewer/ui/Values.vue'

interface Props {
  /** one resource's properties, from getDescriptiveProperties (the parent renders the label) */
  properties: Properties
  /** split the properties into titled sections (Attribution & rights, Metadata, Links) */
  grouped?: boolean
}

const props = withDefaults(defineProps<Props>(), { grouped: false })

// the `links` slot adds content at the end of the Links group (e.g. the manifest link)
const slots = defineSlots<{ links?: () => unknown }>()

const rightsHref = computed(() => rightsLink(props.properties.rights))

// groups in display order; a group without content is left out.
// A function, not a computed: slot presence is not reactive, so it is read on every render.
const visibleGroups = () => {
  const { requiredStatement, rights, provider, metadata, homepage } = props.properties
  return [
    {
      id: 'attribution',
      title: 'Attribution & rights',
      show: !!requiredStatement || !!rights || provider.length > 0
    },
    { id: 'metadata', title: 'Metadata', show: metadata.length > 0 },
    { id: 'links', title: 'Links', show: homepage.length > 0 || !!slots.links }
  ].filter((group) => group.show)
}
</script>
