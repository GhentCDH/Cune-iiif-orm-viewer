import type { Annotation } from '@iiif/parser/presentation-3/types'

export interface ManifestViewerProps {
  verbose: boolean,
  manifestId: string,
  viewerStateId?: string
}

export interface ViewerPanel {
  id: string
  label: string
  icon: string
  component: any
  visible: boolean
  enabled: boolean
  storeId?: string
  panelWeight: number
  iconWeight: number
  width?: number // (pixels)
  minWidth?: number // (pixels)
  maxWidth?: number // (pixels)
  // whether the panel has something to show for the current canvas; panels without it are always available
  isAvailable?: PanelAvailability
}

// the store data a panel's availability may read (a typed view of the viewer store)
export type PanelAvailabilityState = {
  hasLayers: boolean
  annotations: Annotation[]
}

export type PanelAvailability = (state: PanelAvailabilityState) => boolean

export interface Layer {
  id: string
  opacity: number
  enabled: boolean
  label?: string
  thumbnail?: string
}

export type LayerState = Pick<Layer, 'opacity' | 'id'>

export interface LayerPreset {
  id: string
  label: string
  layerStates: LayerState[]
}

export interface ViewerPanelState {
  id: string,
  enabled: boolean
  // whether the panel has something to show for the current canvas (default true)
  available?: boolean
  visible: boolean
  optionsVisible: boolean
}

export type ViewerPanelStateList = Array<ViewerPanelState>

export interface ImageControlsScope {
  zoomIn: () => void
  zoomOut: () => void
  goHome: () => void
  rotateLeft: () => void
  rotateRight: () => void
  osd: any
  previousCanvas: () => void
  nextCanvas: () => void
  canvasIndex: number
  canvasCount: number
  toggleFullscreen: () => Promise<void>
  isFullscreen: boolean
}

export type ManifestViewerSlots = {
  'image-controls-bottom'?: (scope: ImageControlsScope) => any
  'image-controls-top'?: (scope: ImageControlsScope) => any
  // unknown rather than any (no-explicit-any); align the others when the slots are renamed
  'image-controls-bottom-right'?: (scope: ImageControlsScope) => unknown
  'image-controls-top-right'?: (scope: ImageControlsScope) => unknown
}