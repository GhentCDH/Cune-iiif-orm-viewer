<template>
  <ViewerPanel v-bind="props" scrollable>
    <div v-for="translation in translations" class="leading-loose">
      {{ translation }}
    </div>
  </ViewerPanel>
</template>

<script setup lang="ts">
import ViewerPanel, { type ViewerPanelProps } from '@/components/ManifestViewer/ui/ViewerPanel.vue'
import { useViewerState } from '@/stores/viewerState'
import { computed } from 'vue'
import { getTranslations } from './content.ts'

const props = defineProps<ViewerPanelProps>()

const viewerState = useViewerState(props.viewerStateId)

const translations = computed(() => getTranslations(viewerState.annotations))
</script>