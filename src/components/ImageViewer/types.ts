import type { TiledImageOptions } from 'openseadragon'
import type { Annotation } from '@iiif/parser/presentation-3/types'
import type { PopupPlacement } from './popupPlacement'

export interface ImageViewerProps {
  annotations: Annotation[],
  tileSources: TiledImageOptions[],
  annotationStyle?: AnnotationStyle
  hoveredAnnotationIds?: string[]
  activeAnnotationIds?: string[]
  showAnnotations?: boolean
  verbose?: boolean,
  rotation?: number,
  zoom?: number | null,
  center?: { x: number, y: number }
}

export interface AnnotationStyle {
  default?: BoxStyle
  hover?: BoxStyle
  active?: BoxStyle
  activeHover?: BoxStyle
}

export interface BoxStyle {
  backgroundColor?: string // colour or gradient function
  opacity?: number
  borderColor?: string
  borderWidth?: string | number
  borderStyle?: string // 'solid' only
  outlineColor?: string
  outlineWidth?: string | number
  outlineOffset?: string | number
  outlineStyle?: string // 'solid' only

  // Parsed.
  boxShadow?: string
  border?: string // 'solid' only
  outline?: string // 'solid' only
  background?: string // Alias for `backgroundColor:`
}

/** Scope of the ImageViewer's `annotation-popup` slot. */
export interface AnnotationPopupScope {
  annotationId: string
  annotation: Annotation
  placement: PopupPlacement
}
