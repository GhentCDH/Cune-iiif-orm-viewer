/** A box in px, relative to the viewer element. */
export type ScreenBox = { left: number; top: number; right: number; bottom: number }
export type Size = { width: number; height: number }
export type PopupPlacement = 'top' | 'bottom'
/** The popup's top-left corner in px, relative to the viewer element, and its side of the shape. */
export type PopupAnchor = { x: number; y: number; placement: PopupPlacement }

/** The box around a set of points, e.g. the screen positions of a rotated shape's corners. */
export function boundsOfPoints(points: { x: number; y: number }[]): ScreenBox {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return {
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...xs),
    bottom: Math.max(...ys)
  }
}

/**
 * Place a popup centred above a shape's box, or below it when there is no room above. It stays
 * within the container horizontally; when it fits on neither side, it is pinned to the top.
 */
export function placePopup(box: ScreenBox, popup: Size, container: Size, gap = 8): PopupAnchor {
  const centre = (box.left + box.right) / 2
  const maxX = Math.max(0, container.width - popup.width)
  const x = Math.min(Math.max(centre - popup.width / 2, 0), maxX)

  const above = box.top - gap - popup.height
  if (above >= 0) return { x, y: above, placement: 'top' }

  const below = box.bottom + gap
  if (below + popup.height <= container.height) return { x, y: below, placement: 'bottom' }

  return { x, y: 0, placement: 'top' }
}
