<template>
  <ViewerPanel v-bind="props" scrollable>
    <div v-if="viewerState.isReady" class="info-panel">
      <h2 class="font-semibold text-lg mb-2">{{ manifestProperties.label || 'Untitled' }}</h2>
      <DescriptiveProperties :properties="manifestProperties" grouped>
        <template v-if="isHttpUrl(viewerState.manifestId)" #links>
          <ManifestLink :url="viewerState.manifestId" />
        </template>
      </DescriptiveProperties>

      <section v-if="hasDescriptiveProperties(canvasProperties)" class="info-panel__canvas mt-4">
        <SectionTitle :level="3">This canvas</SectionTitle>
        <div class="text-sm mb-2">{{ canvasLabel }}</div>
        <DescriptiveProperties :properties="canvasProperties" />
      </section>
    </div>
  </ViewerPanel>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useViewerState } from '@/stores/viewerState'
import { getDescriptiveProperties, hasDescriptiveProperties } from '@/lib/DescriptiveProperties.ts'
import { isHttpUrl } from '@/lib/HtmlUtility.ts'

import ViewerPanel, { type ViewerPanelProps } from '@/components/ManifestViewer/ui/ViewerPanel.vue'
import DescriptiveProperties from '@/components/ManifestViewer/panels/info/DescriptiveProperties.vue'
import ManifestLink from '@/components/ManifestViewer/panels/info/ManifestLink.vue'
import SectionTitle from '@/components/ManifestViewer/ui/SectionTitle.vue'

const props = defineProps<ViewerPanelProps>()

const viewerState = useViewerState(props.viewerStateId)

const manifestProperties = computed(() =>
  getDescriptiveProperties(viewerState.manifest, viewerState.language)
)

// follows the current canvas (canvas navigation)
const canvasProperties = computed(() =>
  getDescriptiveProperties(viewerState.canvas, viewerState.language)
)

// IIIF: clients must render a canvas label, and should generate one when it is missing
const canvasLabel = computed(
  () => canvasProperties.value.label || `Canvas ${viewerState.canvasIndex + 1}`
)
</script>
