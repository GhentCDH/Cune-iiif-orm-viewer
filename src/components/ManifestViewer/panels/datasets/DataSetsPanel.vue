<template>
  <ViewerPanel v-bind="props" scrollable>
    <div v-if="viewerState.isReady" class="data-sets-panel">
      <p v-if="showRightsNotice" class="data-sets-panel__rights flex items-center gap-2 mb-3">
        <i class="pi pi-info-circle" aria-hidden="true" />
        <span>Check the rights and attribution before reusing.</span>
        <Button
          label="Open Info panel"
          aria-label="Open Info panel for rights and attribution"
          link
          size="small"
          class="p-0"
          @click="viewerState.setPanelVisibility('metadata', true)"
        />
      </p>

      <section v-for="section in sections" :key="section.id" class="mb-3">
        <h2 class="mb-1"><SectionLabel>{{ section.label }}</SectionLabel></h2>
        <ResourceLinks :links="section.links" download class="space-y-1" />
      </section>

      <p v-if="sections.length === 0" class="text-sm">Nothing to download for this canvas.</p>
    </div>
  </ViewerPanel>
</template>

<script setup lang="ts">
import { watch, onMounted, computed } from 'vue'
import Button from 'primevue/button'
import { useViewerState } from '@/stores/viewerState'
import { useVault } from '@/lib/useVault.ts'
import {
  getLinkedResources,
  getResourceLinks,
  hasRightsInformation,
  lastPathSegment,
  type ExternalLink
} from '@/lib/DescriptiveProperties.ts'

import ViewerPanel, {
  type ViewerPanelProps
} from '@/components/ManifestViewer/ui/ViewerPanel.vue'
import ResourceLinks from '@/components/ManifestViewer/ui/ResourceLinks.vue'
import SectionLabel from '@/components/ManifestViewer/ui/SectionLabel.vue'

const props = defineProps<ViewerPanelProps>()

const viewerState = useViewerState(props.viewerStateId)
const vault = useVault()

// Initialize on mount in case manifest is already loaded
onMounted(() => {
  // initState()
})

// Watch for manifest to be loaded
watch(
  () => viewerState.manifestLoaded,
  (loaded) => {
    // initState()
  }
)

const resetState = () => {
  viewerState.disablePanel(props.panelId)
}

// the manifest and the current canvas (follows canvas navigation)
const resources = computed(() => [viewerState.manifest, viewerState.canvas])

// the manifest URL and rights/attribution live in the info panel: point users there
const showRightsNotice = computed(() =>
  hasRightsInformation(resources.value, viewerState.language)
)

// the painted images (one per layer) of the current canvas, as the publisher made them available
const imageLinks = computed(() =>
  getResourceLinks(
    viewerState.images.map((id: string) => vault.getObject(id)),
    viewerState.language,
    (_id, index) => `Image ${index + 1}`
  )
)

// only external annotation pages: embedded pages have no URL of their own. Hidden while loading:
// until the new canvas's pages are in, the store still holds the previous canvas's page ids.
const annotationLinks = computed(() =>
  viewerState.annotationsLoading
    ? []
    : getResourceLinks(
        viewerState.annotationPageIds.map((id: string) => vault.getObject(id) ?? { id }),
        viewerState.language,
        lastPathSegment
      )
)

interface Section {
  id: string
  label: string
  links: ExternalLink[]
}

// empty sections are left out
const sections = computed((): Section[] =>
  [
    {
      id: 'rendering',
      label: 'Downloads',
      links: getLinkedResources(resources.value, 'rendering', viewerState.language)
    },
    { id: 'images', label: 'Images', links: imageLinks.value },
    { id: 'annotations', label: 'Annotations', links: annotationLinks.value },
    {
      id: 'seeAlso',
      label: 'Data',
      links: getLinkedResources(resources.value, 'seeAlso', viewerState.language)
    }
  ].filter((section) => section.links.length > 0)
)
</script>
