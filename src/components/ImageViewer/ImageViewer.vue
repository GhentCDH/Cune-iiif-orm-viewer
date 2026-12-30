<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, toRefs, useTemplateRef, watch } from 'vue'
import { useElementSize } from '@vueuse/core'

import { type AnnotationPopupScope, type ImageViewerProps } from '@/components/ImageViewer/types'
import {
  boundsOfPoints,
  placePopup,
  type PopupAnchor,
  type ScreenBox
} from '@/components/ImageViewer/popupPlacement'

import VueOpenSeadragon from '../VueOpenSeadragon/VueOpenSeadragon.vue'
import {
  Point,
  Viewer as OpenSeadragonViewer,
  type Options as OpenSeadragonOptions,
  type Viewer
} from 'openseadragon'
import type {
  AnnotationState,
  ImageAnnotation,
  OpenSeadragonAnnotator,
  W3CImageAnnotation
} from '@annotorious/openseadragon'
import type { DrawingStyle } from '@annotorious/annotorious'
import type { Annotation } from '@iiif/parser/presentation-3/types'

type AnnotationMap = Map<string, Annotation>

// event configuration
const emit = defineEmits<{
  ready: [osd: Viewer, annotorious: OpenSeadragonAnnotator]
  annotationClick: [annotationId: string]
  annotationMouseOver: [annotationId: string]
  annotationMouseLeave: [annotationId: string]
  zoom: [zoom: number]
  rotate: [rotation: number]
  pan: [center: { x: number; y: number }]
}>()

defineSlots<{
  default(props: {
    zoomIn: () => void
    zoomOut: () => void
    goHome: () => void
    osd: OpenSeadragonViewer | undefined
    rotateLeft: () => void
    rotateRight: () => void
  }): unknown
  // the annotation hovered in the image (not in other panels), drawn next to its shape
  'annotation-popup'(props: AnnotationPopupScope): unknown
}>()

// props
const props = withDefaults(defineProps<ImageViewerProps>(), {
  annotationStyle: () => {
    return {
      default: {
        borderWidth: 1.3,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        backgroundColor: 'rgba(255, 255, 255, 0.0)'
      },
      hover: {
        borderWidth: 1.3,
        borderColor: 'rgba(255, 255, 0, 0.6)'
      },
      active: {
        borderWidth: 1.3,
        borderColor: 'rgba(0, 255, 0, 0.6)'
      },
      activeHover: {
        borderWidth: 1.3,
        borderColor: 'rgba(0, 0, 255, 0.6)'
      }
    }
  },
  tileSources: () => [],
  annotations: () => [],
  hoveredAnnotationIds: () => [],
  activeAnnotationIds: () => [],
  showAnnotations: true,
  verbose: false,
  rotation: 0,
})

const { zoom, center, rotation } = toRefs(props)

// get root element based on ref name
const osd = ref<OpenSeadragonViewer>()
const annotorious = ref<OpenSeadragonAnnotator>()
const osdOptions: OpenSeadragonOptions = {
  showZoomControl: false,
  showHomeControl: false,
  showFullPageControl: false,
  showFlipControl: false,
  showRotationControl: false,
  animationTime: 0.2,
  // @ts-ignore
  silenceMultiImageWarnings: true
}

const {
  verbose,
  showAnnotations,
  tileSources,
  annotations,
  activeAnnotationIds,
  hoveredAnnotationIds
} = toRefs(props)

const annotationsMap = computed<AnnotationMap>(() => {
  const map: AnnotationMap = new Map()
  annotations.value.forEach((anno: Annotation) => {
    map.set(anno.id, anno)
  })
  return map
})

const annotationIdSet = new Set<string>()

// Watch both annotation ID arrays together.
// Previously two separate watchers: the first incorrectly used activeAnnotationIds.value
// (a snapshot of the array at setup time) instead of the ref, so prop replacements
// never triggered it. A single watcher on both refs is correct and avoids duplicate
// updateAnnotationStyles calls when both change in the same tick.
watch([activeAnnotationIds, hoveredAnnotationIds], () => {
  verbose.value && console.log('* annotation IDs updated', activeAnnotationIds.value, hoveredAnnotationIds.value)
  updateAnnotationStyles()
})

// onMounted
onMounted(() => {
  verbose.value && console.log('* canvas viewer mounted *')
})

let eventsInitialized = false

const initEvents = () => {
  if (eventsInitialized) return
  if (!osd.value || !annotorious.value) return

  annotorious.value.on('clickAnnotation', (anno: ImageAnnotation, e: PointerEvent) => {
    e.stopPropagation()
    onAnnotationClick(anno.id)
  })

  annotorious.value.on('mouseEnterAnnotation', (anno: ImageAnnotation) => {
    onAnnotationMouseOver(anno.id)
    showPopup(anno.id)
  })

  annotorious.value.on('mouseLeaveAnnotation', (anno: ImageAnnotation) => {
    onAnnotationMouseOut(anno.id)
    hidePopup(anno.id)
  })

  eventsInitialized = true
}

const getAnnotation = (id: string): Annotation => {
  return annotationsMap.value.get(id) as Annotation
}

/* popup: the annotation hovered in the image, placed over its shape */
const popupAnnotationId = ref<string | null>(null)
const popupBox = shallowRef<ScreenBox | null>(null)
const popupElement = useTemplateRef<HTMLElement>('popupElement')
const { width: popupWidth, height: popupHeight } = useElementSize(popupElement)

const popupAnnotation = computed(() =>
  popupAnnotationId.value ? annotationsMap.value.get(popupAnnotationId.value) : undefined
)

const popupAnchor = computed<PopupAnchor | null>(() => {
  if (!popupBox.value || !osd.value) return null
  const container = osd.value.viewport.getContainerSize()
  return placePopup(
    popupBox.value,
    { width: popupWidth.value, height: popupHeight.value },
    { width: container.x, height: container.y }
  )
})

// The shape's box on screen: its bounds in image pixels (Annotorious keeps them in its store; the
// event payload is W3C and has none), with the corners mapped through the first image, which
// Annotorious draws on. Mapping all 4 corners keeps the box right when the viewer is rotated.
const screenBoxOf = (annotationId: string): ScreenBox | null => {
  const item = osd.value?.world.getItemAt(0)
  const bounds = annotorious.value?.state?.store?.getAnnotation(annotationId)?.target?.selector
    ?.geometry?.bounds
  if (!item || !bounds) return null
  const { minX, minY, maxX, maxY } = bounds
  return boundsOfPoints(
    [
      [minX, minY],
      [maxX, minY],
      [maxX, maxY],
      [minX, maxY]
    ].map(([x, y]) => item.imageToViewerElementCoordinates(new Point(x, y)))
  )
}

const onViewportUpdate = () => {
  if (popupAnnotationId.value) popupBox.value = screenBoxOf(popupAnnotationId.value)
}

let viewportHandlerAdded = false

const setViewportHandler = (add: boolean) => {
  if (!osd.value || add === viewportHandlerAdded) return
  if (add) osd.value.addHandler('update-viewport', onViewportUpdate)
  else osd.value.removeHandler('update-viewport', onViewportUpdate)
  viewportHandlerAdded = add
}

const showPopup = (annotationId: string) => {
  popupAnnotationId.value = annotationId
  popupBox.value = screenBoxOf(annotationId)
  setViewportHandler(true)
}

const hidePopup = (annotationId: string) => {
  if (popupAnnotationId.value !== annotationId) return
  popupAnnotationId.value = null
  popupBox.value = null
  setViewportHandler(false)
}

onUnmounted(() => setViewportHandler(false))

/* styling */
const convertStyle = (style: any) => {
  return {
    stroke: style.borderColor,
    strokeWidth: style.borderWidth,
    fill: style.backgroundColor
  }
}

const getAnnotationStyle = (anno: Annotation) => {
  const signIsHovered = hoveredAnnotationIds.value.includes(anno.id)
  if (!showAnnotations.value && !signIsHovered) return { opacity: 0 }

  const signIsActive = activeAnnotationIds.value.includes(anno.id)

  const style =
    signIsHovered && signIsActive
      ? props.annotationStyle.activeHover
      : signIsActive
        ? props.annotationStyle.active
        : signIsHovered
          ? props.annotationStyle.hover
          : props.annotationStyle.default

  return { ...props.annotationStyle.default, ...style }
}

const annotationStyler = (
  anno: ImageAnnotation,
  state?: AnnotationState | undefined
): DrawingStyle => {
  return convertStyle(getAnnotationStyle(getAnnotation(anno.id) as Annotation))
}

const updateAnnotationStyles = (annotationIds?: string[]) => {
  // trigger annotorious redraw
  annotorious.value && annotorious.value.setStyle(annotationStyler)
}
// }, 5);

/* event handlers */
const onAnnotationClick = (annotationId: string) => {
  emit('annotationClick', annotationId)
}

const onAnnotationMouseOver = (annotationId: string) => {
  if (!annotationIdSet.has(annotationId)) {
    annotationIdSet.add(annotationId)
    verbose.value && console.log('* emit annotationMouseOver event', annotationId)
    emit('annotationMouseOver', annotationId)
  }
}

const onAnnotationMouseOut = (annotationId: string) => {
  if (annotationIdSet.has(annotationId)) {
    annotationIdSet.delete(annotationId)
    verbose.value && console.log('* emit annotationMouseLeave event', annotationId)
    emit('annotationMouseLeave', annotationId)
  }
}

const onReady = (osdInstance: OpenSeadragonViewer, annotoriousInstance: OpenSeadragonAnnotator) => {
  osd.value = osdInstance
  annotorious.value = annotoriousInstance

  // init events
  initEvents()

  // emit event
  verbose.value && console.log('* emit ready event', osd, annotorious)
  emit('ready', osd.value, annotorious.value)
}

// slot methods
const zoomIn = () => {
  osd.value?.viewport.zoomBy(1.2)
}

const zoomOut = () => {
  osd.value?.viewport.zoomBy(0.8)
}

const goHome = () => {
  osd.value?.viewport.setRotation(0)
  osd.value?.viewport.goHome()
}

const rotateLeft = () => {
  osd.value?.viewport.setRotation(osd.value?.viewport.getRotation() - 90)
}

const rotateRight = () => {
  osd.value?.viewport.setRotation(osd.value?.viewport.getRotation() + 90)
}
</script>

<template>
  <div class="canvas-viewer">
    <VueOpenSeadragon
      :options="osdOptions"
      :tile-sources="tileSources"
      :annotations="annotations as W3CImageAnnotation[]"
      :rotation="rotation"
      :zoom="zoom"
      :pan="center"
      :annotationStyle="annotationStyler"
      :verbose="verbose"
      :showAnnotations="showAnnotations"
      @ready="onReady"
      @zoom="(v) => emit('zoom', v)"
      @pan="(v) => emit('pan', v)"
      @rotate="(v) => emit('rotate', v)"
      @click-annotation="onAnnotationClick"
      @mouse-enter-annotation="onAnnotationMouseOver"
      @mouse-leave-annotation="onAnnotationMouseOut"
    >
      <slot
        :zoomIn="zoomIn"
        :zoomOut="zoomOut"
        :goHome="goHome"
        :osd="osd"
        :rotateLeft="rotateLeft"
        :rotateRight="rotateRight"
      />
    </VueOpenSeadragon>
    <div
      v-if="popupAnnotationId && popupAnnotation && popupAnchor && $slots['annotation-popup']"
      ref="popupElement"
      class="image-viewer__popup"
      :style="{ left: `${popupAnchor.x}px`, top: `${popupAnchor.y}px` }"
    >
      <slot
        name="annotation-popup"
        :annotationId="popupAnnotationId"
        :annotation="popupAnnotation"
        :placement="popupAnchor.placement"
      />
    </div>
  </div>
</template>

<style>
.canvas-viewer {
  position: relative;
  width: 100%;
  height: 100%;

  .vue-openseadragon {
    position: relative;
    width: 100%;
    height: 100%;
  }

  /* outside OSD's overlay, so its pointer-events rule doesn't apply: the popup must never catch
     the pointer, or the shape under it would lose the hover */
  .image-viewer__popup {
    position: absolute;
    z-index: 40;
    /* its own width, not what is left right of `left`: near the right edge an auto width would
       shrink and wrap the content instead of letting placePopup shift it left */
    width: max-content;
    max-width: 100%;
    pointer-events: none;
  }
}
</style>
