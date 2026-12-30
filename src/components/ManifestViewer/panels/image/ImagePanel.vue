<template>
  <div ref="imagePanel" class="image-panel w-full h-full relative">
    <ImageViewer
      class="bg-black w-full h-full"
      :key="`${viewerState.manifestId}|${viewerState.canvasId}`"
      :tileSources="tileSources"
      :annotations="viewerState.annotations"
      :hovered-annotation-ids="viewerState.hoveredAnnotationIds"
      :annotationStyle="annotationStyle"
      :showAnnotations="viewerState.showAnnotations"
      :zoom="viewerState.viewPort.zoom"
      :center="viewerState.viewPort.center"
      :rotation="viewerState.viewPort.rotation"
      height="1"
      @annotationClick="onAnnotationClick"
      @annotationMouseOver="onAnnotationMouseOver"
      @annotationMouseLeave="onAnnotationMouseLeave"
      @zoom="onZoom"
      @pan="onPan"
      @rotate="onRotate"
      :verbose="viewerState.verbose"
    >
      <template #annotation-popup="{ annotation }">
        <AnnotationPopup :bodies="getTextualBodies(annotation, viewerState.language)" />
      </template>
      <template #default="slotProps">
      <div aria-label="Viewport controls" class="absolute flex left-3 bottom-3 z-50 gap-2">
        <ImageViewerButton
          icon="pi pi-home"
          aria-label="Home"
          title="Home"
          @click="slotProps.goHome()"
        />
        <ImageViewerButton
          icon="pi pi-search-plus"
          aria-label="Zoom in"
          title="Zoom in"
          @click="slotProps.zoomIn()"
        />
        <ImageViewerButton
          icon="pi pi-search-minus"
          aria-label="Zoom out"
          title="Zoom out"
          @click="slotProps.zoomOut()"
        />
        <ImageViewerButton
          icon="ci ci-rotate-left"
          aria-label="Rotate left"
          @click="slotProps.rotateLeft()"
          title="Rotate left"
        />
        <ImageViewerButton
          icon="ci ci-rotate-right"
          aria-label="Rotate right"
          @click="slotProps.rotateRight()"
          title="Rotate right"
        />
        <ViewerSlot
          name="image-controls-bottom"
          :slot-props="controlsScope(slotProps)"
        />
      </div>
      <div aria-label="Annotation toggles" class="absolute flex left-3 top-3 z-50 gap-2">
        <ImageViewerToggle
          v-model="viewerState.showAnnotations"
          aria-label="Toggle annotation visibility"
          title="Toggle annotation visibility"
          onIcon="ci ci-polygon"
          offIcon="ci ci-polygon"
        />
        <ViewerSlot
          name="image-controls-top"
          :slot-props="controlsScope(slotProps)"
        />
      </div>
      <div aria-label="Canvas navigation" class="absolute flex right-3 bottom-3 z-50 gap-2">
        <CanvasNavigation
          v-if="viewerState.canvasCount > 1"
          ref="canvasNavigation"
          :has-previous="viewerState.hasPreviousCanvas"
          :has-next="viewerState.hasNextCanvas"
          :previous-label="canvasLabel(viewerState.previousCanvasId)"
          :next-label="canvasLabel(viewerState.nextCanvasId)"
          @previous="navigate('previous')"
          @next="navigate('next')"
        />
        <ViewerSlot name="image-controls-bottom-right" :slot-props="controlsScope(slotProps)" />
      </div>
      <div aria-label="Panel controls" class="absolute flex right-3 top-3 z-50 gap-2">
        <ViewerSlot name="image-controls-top-right" :slot-props="controlsScope(slotProps)" />
        <FullscreenButton
          v-if="fullscreenAvailable"
          :fullscreen="isFullscreen"
          @toggle="toggleFullscreen()"
        />
      </div>
      </template>
    </ImageViewer>
  </div>
</template>

<script setup lang="ts">
import { useViewerState } from '@/stores/viewerState'
import ViewerSlot from '@/components/ManifestViewer/ui/ViewerSlot'
import ImageViewerToggle from '@/components/ManifestViewer/panels/image/ui/ImageViewerToggle.vue'
import ImageViewerButton from '@/components/ManifestViewer/panels/image/ui/ImageViewerButton.vue'
import CanvasNavigation from '@/components/ManifestViewer/panels/image/ui/CanvasNavigation.vue'
import FullscreenButton from '@/components/ManifestViewer/panels/image/ui/FullscreenButton.vue'
import AnnotationPopup from '@/components/ManifestViewer/panels/image/ui/AnnotationPopup.vue'
import { ImageViewer } from '@/components/ImageViewer'
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import type { ViewerPanelProps } from '@/components/ManifestViewer/ui/ViewerPanel.vue'
import type { TiledImageOptions } from 'openseadragon'
import { useVault } from '@/lib/useVault.ts'
import { useImageHelper } from '@/lib/useImageHelper.ts'
import type { ImageControlsScope, Layer } from '@/components/ManifestViewer/types.ts'
import { getLocalizedValue, type LocalizedValue } from '@/lib/LocalizationHelper.ts'
import { applyLayerOpacity } from '@/lib/LayerHelper.ts'
import { getTextualBodies } from '@/lib/AnnotationBodyHelper.ts'
import { isFullscreenAllowed } from '@/lib/FullscreenHelper.ts'
import type { Canvas } from '@iiif/parser/presentation-3/types'
import { useFullscreen } from '@vueuse/core'

type TiledImageOptionsWithId = TiledImageOptions & { id?: string }

// props
const props = defineProps<ViewerPanelProps>()

// stores
const viewerState = useViewerState(props.viewerStateId)
const vault = useVault()

// helpers
const { getImageResource, getImageService } = useImageHelper(vault)

// data
const annotationStyle = ref({
  default: {
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.6)',
    backgroundColor: 'rgba(255, 255, 255, 0)'
  },
  hover: {
    borderColor: 'rgb(255,195,29)',
    borderWidth: 4,
    backgroundColor: 'rgba(255, 255, 255, 0)'
  },
  active: {
    border: '3px solid blue'
  },
  activeHover: {
    border: '3px solid blue',
    backgroundColor: 'rgba(0, 0, 255, 0.1)'
  }
})

const tileSources = ref<TiledImageOptionsWithId[]>([])

// Fullscreen applies to the panel element, not to OSD's own container: the overlay controls stay
// visible, and the element outlives the ImageViewer that is rebuilt for every canvas.
const imagePanel = useTemplateRef<HTMLElement>('imagePanel')
const { isSupported: fullscreenSupported, isFullscreen, toggle } = useFullscreen(imagePanel)
const fullscreenAvailable = computed(() => fullscreenSupported.value && isFullscreenAllowed())

// The browser may refuse (no user activation, an iframe without allow="fullscreen"): warn instead
// of leaving an unhandled rejection.
const toggleFullscreen = () =>
  toggle().catch((error: unknown) => console.warn('Fullscreen request refused:', error))

type ImageViewerControls = Omit<
  ImageControlsScope,
  | 'previousCanvas'
  | 'nextCanvas'
  | 'canvasIndex'
  | 'canvasCount'
  | 'toggleFullscreen'
  | 'isFullscreen'
>

// the scope passed to the image-controls-* slots
const controlsScope = (controls: ImageViewerControls): ImageControlsScope => ({
  zoomIn: controls.zoomIn,
  zoomOut: controls.zoomOut,
  goHome: controls.goHome,
  rotateLeft: controls.rotateLeft,
  rotateRight: controls.rotateRight,
  osd: controls.osd,
  previousCanvas: viewerState.previousCanvas,
  nextCanvas: viewerState.nextCanvas,
  canvasIndex: viewerState.canvasIndex,
  canvasCount: viewerState.canvasCount,
  toggleFullscreen,
  isFullscreen: isFullscreen.value
})

// The navigation lives inside the ImageViewer, which is rebuilt for every canvas: put the focus
// back on the new buttons, so keyboard users can keep paging.
const canvasNavigation = useTemplateRef<InstanceType<typeof CanvasNavigation>>('canvasNavigation')

const navigate = async (direction: 'previous' | 'next') => {
  if (direction === 'next') viewerState.nextCanvas()
  else viewerState.previousCanvas()
  await nextTick()
  canvasNavigation.value?.focus(direction)
}

const canvasLabel = (id: string | null): string => {
  if (!id) return ''
  const canvas = vault.getObject(id) as Canvas | null
  return getLocalizedValue(canvas?.label as LocalizedValue, viewerState.language)
}

const initPanel = () => {
  tileSources.value = generateTileSources()
}

// watch canvasId to re-initialize panel when canvas changes
watch(
  () => viewerState.images,
  (images, previous) => {
    // re-initialize panel
    initPanel()
  }
)

// init panel on mount
onMounted(() => {
  initPanel()
})

const generateTileSources = (): TiledImageOptionsWithId[] => {
  if (!viewerState.canvas || !viewerState.images.length) {
    return []
  }

  const ret: TiledImageOptionsWithId[] = []

  // layers? use layers to build tile sources with opacity
  if (viewerState.hasLayers) {
    viewerState.layers.forEach((layer: Layer, index: number) => {
      const imageResource = getImageResource(layer.id)
      if (!imageResource) {
        console.warn(`Image resource not found for layer id: ${layer.id}`)
        return null
      }
      const imageService = getImageService(imageResource)
      if (!imageService) {
        console.warn(`Image service not found for layer id: ${layer.id}`)
        return null
      }

      ret.push({
        id: layer.id,
        tileSource: imageService.id,
        index: index, // todo: verify index correctness (order?
        opacity: layer.enabled ? (layer.opacity ?? 1) : 0
      } as TiledImageOptions)
    })
    return ret
  }

  // no layers? use viewerState.images with full opacity
  viewerState.images.forEach((imageId: string, index: number) => {
    const imageResource = getImageResource(imageId)
    if (!imageResource) {
      console.warn(`Image resource not found for imageId: ${imageId}`)
      return null
    }
    const imageService = getImageService(imageResource)
    if (!imageService) {
      console.warn(`Image service not found for imageId: ${imageId}`)
      return null
    }

    ret.push({
      id: imageId,
      tileSource: imageService.id,
      index,
      opacity: 1
    } as TiledImageOptions)
  })
  return ret
}

// watch viewerState.layers to update tileSources opacity
watch(
  () =>
    viewerState.layers.map((l: Layer) => ({ id: l.id, enabled: l.enabled, opacity: l.opacity })),
  () => {
    // update tile sources opacity based on layer settings
    applyLayerOpacity(tileSources.value, viewerState.layers)
  },
  { deep: true }
)

const onAnnotationClick = (annotationId: string) => {
  // verbose.value && console.log('APP: annotation click', anno, sign)
  // viewerState.setActiveAnnotationId(annotationId)
}
const onAnnotationMouseOver = (annotationId: string) => {
  // verbose.value && console.log('APP: annotation mouse over', anno, sign)
  viewerState.setHoveredAnnotationIds([annotationId])
  // viewerState.hoverSign(sign)
}
const onAnnotationMouseLeave = (annotationId: string) => {
  // verbose.value && console.log('APP: annotation mouse leave', anno, sign)
  viewerState.clearHoveredAnnotationIds()
}

const onZoom = (zoom: number) => {
  // verbose.value && console.log('APP: zoom level changed', zoomLevel)
  viewerState.setZoom(zoom)
}

const onPan = (center: { x: number; y: number }) => {
  // verbose.value && console.log('APP: pan position changed', panPosition)
  viewerState.setCenter(center.x, center.y)
}

const onRotate = (rotation: number) => {
  // verbose.value && console.log('APP: rotation changed', rotation)
  viewerState.setRotation(rotation)
}
</script>
