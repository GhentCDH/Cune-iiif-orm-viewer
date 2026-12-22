import { ref, shallowRef, computed, type Ref, type ComputedRef, watch } from 'vue'
import { defineStore } from 'pinia'

import { useVault } from '@/lib/useVault.ts'
import { useCanvasHelper } from '@/lib/useCanvasHelper.ts'
import { getFirstLocalizedValue } from '@/lib/LocalizationHelper'
import { useImageHelper } from '@/lib/useImageHelper.ts'

import type { Canvas, Manifest, Annotation } from '@iiif/parser/presentation-3/types'
import { useAnnotationHelper, type AnnotationLoadResult } from '@/lib/useAnnotationHelper.ts'
import type {
  Layer,
  LayerPreset,
  ViewerPanelState,
  ViewerPanelStateList
} from '@/components/ManifestViewer/types'

type ViewerPanelStateMap = { [key: string]: ViewerPanelState }

interface Viewport {
  center: {
    x: number | null
    y: number | null
  }
  zoom: number
  rotation: number
}

const vault = useVault()

const { getAllImages, getChoices } = useCanvasHelper(vault)
const { createImageThumbnail } = useImageHelper(vault)
const { getCanvasAnnotations, getManifestAnnotations, filterAnnotationsByTarget } = useAnnotationHelper(vault)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const useViewerState = (storeId?: string, viewerPanelToggleDefaults?: ViewerPanelStateList): any => {
  return defineStore(storeId ?? 'viewer-state', () => {

  // resource state
  const manifestId = ref<string | null>(null)
  const canvasId = ref<string | null>(null)
  const manifest: Ref<Manifest | null> = shallowRef(null)

  const manifestLoaded = ref(false)

  const verbose = ref(true)

  // language state
  const language = ref('en')

  // panel
  const panels = ref<ViewerPanelStateMap>({})
  if (viewerPanelToggleDefaults) {
    for (const panelState of viewerPanelToggleDefaults) {
      panels.value[panelState.id] = {...panelState}
    }
  }

  // annotation state
  const showAnnotations = ref(true)

  const atfLevel = ref('sign')

  const layers: Ref<Layer[]> = ref([])
  const layerPreset = ref<LayerPreset|null>(null)

  const hoveredAnnotationIds = ref<string[]>([])
  const selectedAnnotationIds = ref<string[]>([])

  // viewport state
  const viewPort = ref<Viewport>({
    center: {
      x: null,
      y: null,
    },
    zoom: 1,
    rotation: 0
  })

  // image resources on the current canvas
  const images = computed(() => {
    verbose.value && console.log('Reset images for canvas', canvasId.value)
    if (!canvasId.value) return []
    const images = getAllImages(canvasId.value)
    verbose.value && console.log('Images for canvas', canvasId.value, images)
    return images
  })

  // watch canvasId to reset layers
  watch(canvasId, (newCanvasId) => {
    if (!newCanvasId) {
      layers.value = []
      return
    }

    const choices = getChoices(newCanvasId)
    const newLayers = []
    if (choices && choices.type === 'single-choice') {
      for (const choice of choices.items) {
        newLayers.push({
          id: choice.id,
          opacity: 1,
          enabled: choice.selected ?? false,
          label: choice.label ? getFirstLocalizedValue(choice.label as any, language.value) : '',
          thumbnail: createImageThumbnail(choice.id)
        } as Layer)
      }
    }
    layers.value = newLayers
  })

  const canvas: ComputedRef<Canvas | null> = computed(() => {
    if (!canvasId.value) return null
    return vault.getObject(canvasId.value) as Canvas
  })

  // Annotations come from two sources, each loaded with watch + shallowRef + a loading flag:
  // - canvas annotations: the current canvas's pages, reloaded when canvasId changes;
  // - manifest annotations: the manifest's own pages, loaded once per manifest and kept when
  //   switching canvas (unfiltered; `annotations` picks those on the current canvas).
  const canvasAnnotations = shallowRef<Annotation[]>([])
  const canvasAnnotationPageIds = shallowRef<string[]>([])
  const canvasAnnotationsLoading = ref(false)

  const manifestAnnotations = shallowRef<Annotation[]>([])
  const manifestAnnotationPageIds = shallowRef<string[]>([])
  const manifestAnnotationsLoading = ref(false)

  // Watch canvasId to load annotations
  watch(canvasId, async (newCanvasId) => {
    if (!newCanvasId) {
      canvasAnnotations.value = []
      canvasAnnotationPageIds.value = []
      canvasAnnotationsLoading.value = false
      return
    }

    verbose.value && console.log('Loading annotations for canvas', newCanvasId)
    canvasAnnotationsLoading.value = true
    let result: AnnotationLoadResult = { annotations: [], externalPageIds: [] }
    try {
      result = await getCanvasAnnotations(newCanvasId)
    } catch (error) {
      console.error('Failed to load annotations for canvas', newCanvasId, error)
    }
    // the canvas changed while loading: that load owns the state now
    if (canvasId.value !== newCanvasId) return
    canvasAnnotations.value = result.annotations
    canvasAnnotationPageIds.value = result.externalPageIds
    canvasAnnotationsLoading.value = false
  }, { immediate: true })

  // Watch the manifest to load its own annotation pages
  watch(manifest, async (newManifest) => {
    manifestAnnotations.value = []
    manifestAnnotationPageIds.value = []
    if (!newManifest) {
      manifestAnnotationsLoading.value = false
      return
    }

    const newManifestId = newManifest.id
    manifestAnnotationsLoading.value = true
    let result: AnnotationLoadResult = { annotations: [], externalPageIds: [] }
    try {
      result = await getManifestAnnotations(newManifestId)
    } catch (error) {
      console.error('Failed to load annotations for manifest', newManifestId, error)
    }
    // the manifest changed while loading
    if (manifest.value?.id !== newManifestId) return
    manifestAnnotations.value = result.annotations
    manifestAnnotationPageIds.value = result.externalPageIds
    manifestAnnotationsLoading.value = false
  })

  // the annotations on the current canvas: its own pages plus manifest annotations that target it
  const annotations = computed<Annotation[]>(() => {
    if (!canvasId.value || manifestAnnotations.value.length === 0) return canvasAnnotations.value
    const fromManifest = filterAnnotationsByTarget(manifestAnnotations.value, canvasId.value)
    // keep the same array when nothing is added, so watchers don't fire for nothing
    if (fromManifest.length === 0) return canvasAnnotations.value
    return [...canvasAnnotations.value, ...fromManifest]
  })
  const annotationsLoading = computed(() => canvasAnnotationsLoading.value || manifestAnnotationsLoading.value)
  // ids of the external annotation pages behind `annotations` (manifest pages first)
  const annotationPageIds = computed<string[]>(() => [
    ...manifestAnnotationPageIds.value,
    ...canvasAnnotationPageIds.value
  ])

  // Computed lifecycle states - makes watching more semantic
  const isReady = computed(() => manifestLoaded.value && canvasId.value !== null)
  const hasImages = computed(() => images.value.length > 0)
  const hasLayers = computed(() => layers.value.length > 0)
  const hasAnnotations = computed(() => annotations.value.length > 0)

  // manifest state actions
  const setManifestId = (id: string): void => {
    manifestId.value = id
  }

  const setCanvasId = (id: string): void => {
    canvasId.value = id
  }

  // panel state actions
  const panelIsVisible = computed(() => (panelId: string): boolean => {
    return panels.value?.[panelId]?.visible ?? false
  })

  const panelIsEnabled = computed(() => (panelId: string): boolean => {
    return panels.value?.[panelId]?.enabled ?? false
  })

  const setPanelVisibility = (panelId: string, visible: boolean) => {
    if (panels.value?.[panelId]) {
      panels.value[panelId].visible = visible
    }
  }

  function togglePanelVisibility(panelId: string) {
    verbose.value && console.log('Toggling panel visibility', panelId)
    verbose.value && console.log('Current panels state', panels.value)
    if (panels.value?.[panelId]) {
      panels.value[panelId].visible = !panels.value[panelId].visible
      verbose.value && console.log('Toggled panel visibility', panelId, panels.value[panelId].visible)
    }
  }

  const setPanelOptionsVisibility = (panelId: string, visible: boolean) => {
    if (panels.value?.[panelId]) {
      panels.value[panelId].optionsVisible = visible
    }
  }

  function togglePanelOptionsVisibility(panelId: string) {
    if (panels.value?.[panelId]) {
      panels.value[panelId].optionsVisible = !panels.value[panelId].optionsVisible
    }
  }

  const enablePanel = (panelId: string) => {
    if (panels.value?.[panelId]) {
      panels.value[panelId].enabled = true
    }
  }

  const disablePanel = (panelId: string) => {
    if (panels.value?.[panelId]) {
      panels.value[panelId].enabled = false
    }
  }

  // layer actions
  function setLayers(newLayers: Layer[]) {
    const applyPreset = layers.value.length === 0
    layers.value = newLayers
    if (applyPreset && layerPreset.value) {
      setLayerPreset(layerPreset.value as LayerPreset)
    }
  }

  // viewport state
  function setRotation(rotation: number) {
    if (viewPort.value.rotation !== rotation) {
      viewPort.value.rotation = rotation
    }
  }

  function setZoom(zoom: number) {
    if (viewPort.value.zoom !== zoom) {
      viewPort.value.zoom = zoom
    }
  }

  function setCenter(x: number, y: number) {
    if (viewPort.value.center.x !== x && viewPort.value.center.y !== y) {
      viewPort.value.center = {x, y}
    }
  }

  function setLayerPreset(preset: LayerPreset) {
    layerPreset.value = preset

    const newLayers: Layer[] = [...layers.value].map((l) => {
      l.enabled = false
      return l
    })

    for (const layerState of preset.layerStates) {
      const index = newLayers.findIndex((l) => l.id === layerState.id)
      if (index !== -1 && !!newLayers[index]) {
        newLayers[index].enabled = true
        newLayers[index].opacity = layerState.opacity
      }
    }

    layers.value = newLayers
  }

  function updateLayerOpacity(layerId: string, opacity: number) {
    const index = layers.value.findIndex((l) => l.id === layerId)
    if (index !== -1 && !!layers.value[index]) {
      layers.value[index].opacity = opacity
    }
  }

  function updateLayerVisibility(layerId: string, enabled: boolean) {
    const index = layers.value.findIndex((l) => l.id === layerId)
    if (index !== -1 && !!layers.value[index]) {
      layers.value[index].enabled = enabled
    }
  }

  const loadManifest = async (id: string) => {
    resetManifestState()
    try {
      const manifestObject = await vault.loadManifestObject(id)
      if (!manifestObject) {
        throw new Error('Manifest could not be loaded')
      }
      manifestId.value = id
      manifest.value = manifestObject as Manifest

      const canvasIds = manifestObject.items.map(item => item.id)
      if (canvasIds.length === 0) {
        throw new Error('Manifest has no canvases')
      }

      // @ts-ignore
      canvasId.value = canvasIds[0]
      manifestLoaded.value = true
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : 'Unknown error'
      console.error('Failed to load manifest', errorMessage)
      resetManifestState()
    }
  }

  const resetManifestState = () => {
    manifestId.value = null
    manifest.value = null
    canvasId.value = null
    manifestLoaded.value = false
  }

  const initPanelStates = (panelStates: ViewerPanelStateList) => {
    for (const panelState of panelStates) {
      panels.value[panelState.id] = { ...panelState }
    }
  }

  const setVerbose = (v: boolean) => {
    verbose.value = v
  }

  const setHoveredAnnotationIds = (ids: string[]) => {
    hoveredAnnotationIds.value = ids
  }

  const clearHoveredAnnotationIds = () => {
    hoveredAnnotationIds.value = []
  }

  // exports
  return {
    panels,
    language,
    // manifest
    manifestId,
    canvasId,
    manifestLoaded,
    loadManifest,
    setCanvasId,
    images,
    annotations,
    annotationsLoading,
    annotationPageIds,
    canvasAnnotations,
    manifestAnnotations,
    canvas,
    manifest,
    // lifecycle state flags
    isReady,
    hasImages,
    hasLayers,
    hasAnnotations,
    /* panels */
    panelIsVisible,
    panelIsEnabled,
    setPanelVisibility,
    setPanelOptionsVisibility,
    enablePanel,
    disablePanel,
    togglePanelVisibility,
    togglePanelOptionsVisibility,
    /* layers */
    layers,
    setLayers,
    layerPreset,
    setLayerPreset,
    updateLayerOpacity,
    updateLayerVisibility,
    // annotations
    hoveredAnnotationIds,
    setHoveredAnnotationIds,
    clearHoveredAnnotationIds,
    showAnnotations,
    // transliteration panel
    atfLevel,
    // viewport
    viewPort,
    setCenter, setZoom, setRotation,
    // settings
    setVerbose, verbose,
    initPanelStates
  }
  })()
}
