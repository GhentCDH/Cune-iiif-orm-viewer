import { describe, expect, it } from 'vitest'
import { boundsOfPoints, placePopup } from '@/components/ImageViewer/popupPlacement.ts'

const container = { width: 600, height: 400 }
const popup = { width: 80, height: 30 }

describe('boundsOfPoints', () => {
  it('returns the screen box around the corners of a rotated shape', () => {
    const corners = [
      { x: 150, y: 10 },
      { x: 250, y: 110 },
      { x: 150, y: 210 },
      { x: 50, y: 110 }
    ]
    expect(boundsOfPoints(corners)).toEqual({ left: 50, top: 10, right: 250, bottom: 210 })
  })
})

describe('placePopup', () => {
  it('centres the popup above the shape', () => {
    const box = { left: 100, top: 200, right: 200, bottom: 260 }
    expect(placePopup(box, popup, container)).toEqual({ x: 110, y: 162, placement: 'top' })
  })

  it('flips below the shape at the top edge', () => {
    const box = { left: 100, top: 20, right: 200, bottom: 80 }
    expect(placePopup(box, popup, container)).toEqual({ x: 110, y: 88, placement: 'bottom' })
  })

  it('keeps the popup inside the left and right edges', () => {
    expect(placePopup({ left: 0, top: 200, right: 20, bottom: 260 }, popup, container).x).toBe(0)
    expect(placePopup({ left: 580, top: 200, right: 600, bottom: 260 }, popup, container).x).toBe(
      520
    )
  })

  it('pins to the top when neither side fits', () => {
    const box = { left: 100, top: 10, right: 200, bottom: 90 }
    expect(placePopup(box, popup, { width: 600, height: 100 })).toEqual({
      x: 110,
      y: 0,
      placement: 'top'
    })
  })

  it('starts at the left edge when the popup is wider than the panel', () => {
    const box = { left: 10, top: 200, right: 50, bottom: 260 }
    expect(placePopup(box, popup, { width: 60, height: 400 }).x).toBe(0)
  })
})
