import { ref, shallowRef, computed, type Ref, type ComputedRef, watch, onWatcherCleanup } from 'vue'
import { defineStore } from 'pinia'
import { createSequenceHelper } from '@iiif/helpers'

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
  /** null: not set yet, the image viewer shows its home view (the whole image) */
  zoom: number | null
  rotation: number
}

const vault = useVault()

const { getAllImages, getChoices } = useCanvasHelper(vault)
const { createImageThumbnail } = useImageHelper(vault)
const { getCanvasAnnotations, getManifestAnnotations, filterAnnotationsByTarget } = useAnnotationHelper(vault)
const sequenceHelper = createSequenceHelper(vault)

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

  // canvas state: belongs to the current canvas and is reset by resetCanvasState() when the
  // canvas changes. Add new canvas-scoped state here, with a line in resetCanvasState().
  const layerPreset = ref<LayerPreset|null>(null)

  const hoveredAnnotationIds = ref<string[]>([])
  const selectedAnnotationIds = ref<string[]>([])

  const initialViewport = (): Viewport => ({
    center: {
      x: null,
      y: null,
    },
    zoom: null,
    rotation: 0
  })
  const viewPort = ref<Viewport>(initialViewport())

  const resetCanvasState = () => {
    layerPreset.value = null
    hoveredAnnotationIds.value = []
    selectedAnnotationIds.value = []
    viewPort.value = initialViewport()
  }

  // canvas sequence: the canvas ids in reading order (no paging: one canvas at a time)
  const canvasIds = computed<string[]>(() => {
    if (!manifest.value) return []
    const normalized = vault.get({ id: manifest.value.id, type: 'Manifest' })
    const [items] = sequenceHelper.getManifestSequence(normalized, { disablePaging: true })
    if (items.length > 0) return items.map((item) => item.id)
    return manifest.value.items.map((item) => item.id)
  })
  const canvasCount = computed(() => canvasIds.value.length)
  const canvasIndex = computed(() =>
    canvasId.value ? canvasIds.value.indexOf(canvasId.value) : -1
  )
  const previousCanvasId = computed<string | null>(() =>
    canvasIndex.value > 0 ? canvasIds.value[canvasIndex.value - 1] ?? null : null
  )
  const nextCanvasId = computed<string | null>(() =>
    canvasIndex.value !== -1 ? canvasIds.value[canvasIndex.value + 1] ?? null : null
  )
  const hasPreviousCanvas = computed(() => previousCanvasId.value !== null)
  const hasNextCanvas = computed(() => nextCanvasId.value !== null)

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

    let cancelled = false
    onWatcherCleanup(() => (cancelled = true))

    verbose.value && console.log('Loading annotations for canvas', newCanvasId)
    canvasAnnotationsLoading.value = true
    let result: AnnotationLoadResult = { annotations: [], externalPageIds: [] }
    try {
      result = await getCanvasAnnotations(newCanvasId)
    } catch (error) {
      console.error('Failed to load annotations for canvas', newCanvasId, error)
    }
    // the canvas changed while loading: that load owns the state now
    if (cancelled) return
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

    let cancelled = false
    onWatcherCleanup(() => (cancelled = true))

    const newManifestId = newManifest.id
    manifestAnnotationsLoading.value = true
    let result: AnnotationLoadResult = { annotations: [], externalPageIds: [] }
    try {
      result = await getManifestAnnotations(newManifestId)
    } catch (error) {
      console.error('Failed to load annotations for manifest', newManifestId, error)
    }
    // the manifest changed while loading
    if (cancelled) return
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

  // every canvas change goes through here, so the canvas state is reset before the next render
  const setCanvasId = (id: string): void => {
    if (canvasId.value === id) return
    resetCanvasState()
    canvasId.value = id
  }

  const goToCanvas = (id: string): void => {
    if (canvasIds.value.includes(id)) setCanvasId(id)
  }

  const previousCanvas = (): void => {
    if (previousCanvasId.value) setCanvasId(previousCanvasId.value)
  }

  const nextCanvas = (): void => {
    if (nextCanvasId.value) setCanvasId(nextCanvasId.value)
  }

  // panel state actions
  const panelIsVisible = computed(() => (panelId: string): boolean => {
    return panels.value?.[panelId]?.visible ?? false
  })

  // a panel without an availability flag counts as available
  const panelIsAvailable = computed(() => (panelId: string): boolean => {
    return panels.value?.[panelId]?.available ?? true
  })

  // enabled by the host (enablePanel/disablePanel) and available for the current canvas
  const panelIsEnabled = computed(() => (panelId: string): boolean => {
    return (panels.value?.[panelId]?.enabled ?? false) && panelIsAvailable.value(panelId)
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

  // a disabled panel is closed too; enablePanel doesn't reopen it
  const disablePanel = (panelId: string) => {
    if (panels.value?.[panelId]) {
      panels.value[panelId].enabled = false
      panels.value[panelId].visible = false
    }
  }

  // whether the panel has something to show; set by the viewer from the panel's own check
  const setPanelAvailable = (panelId: string, available: boolean) => {
    if (panels.value?.[panelId]) {
      panels.value[panelId].available = available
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

  // each loadManifest call takes a number; a load that a newer call replaced is dropped
  let manifestLoadCount = 0

  const loadManifest = async (id: string) => {
    const load = ++manifestLoadCount
    resetManifestState()
    try {
      const manifestObject = await vault.loadManifestObject(id)
      if (load !== manifestLoadCount) return
      if (!manifestObject) {
        throw new Error('Manifest could not be loaded')
      }
      manifestId.value = id
      manifest.value = manifestObject as Manifest

      const firstCanvasId = canvasIds.value[0]
      if (!firstCanvasId) {
        throw new Error('Manifest has no canvases')
      }

      setCanvasId(firstCanvasId)
      manifestLoaded.value = true
    } catch (e) {
      if (load !== manifestLoadCount) return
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
    // canvas navigation
    canvasIds,
    canvasIndex,
    canvasCount,
    previousCanvasId,
    nextCanvasId,
    hasPreviousCanvas,
    hasNextCanvas,
    previousCanvas,
    nextCanvas,
    goToCanvas,
    resetCanvasState,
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
    panelIsAvailable,
    setPanelAvailable,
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
    selectedAnnotationIds,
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
