import { describe, expect, it } from 'vitest'
import { applyLayerOpacity } from '@/lib/LayerHelper.ts'
import type { Layer } from '@/components/ManifestViewer/types.ts'

const layer = (id: string, enabled: boolean, opacity: number): Layer => ({ id, enabled, opacity })

describe('applyLayerOpacity', () => {
  it('keeps the opacity of a tile source that has no layer', () => {
    // a canvas without a Choice: the store has no layers at all
    const tileSources = [{ id: 'image', opacity: 1 }]
    applyLayerOpacity(tileSources, [])
    expect(tileSources[0]!.opacity).toBe(1)
  })

  it('gives a tile source the opacity of its enabled layer', () => {
    const tileSources = [{ id: 'a', opacity: 1 }]
    applyLayerOpacity(tileSources, [layer('a', true, 0.4)])
    expect(tileSources[0]!.opacity).toBe(0.4)
  })

  it('hides the tile source of a disabled layer', () => {
    const tileSources = [{ id: 'a', opacity: 1 }]
    applyLayerOpacity(tileSources, [layer('a', false, 0.4)])
    expect(tileSources[0]!.opacity).toBe(0)
  })

  it('matches tile sources to layers by id', () => {
    const tileSources = [
      { id: 'a', opacity: 1 },
      { id: 'b', opacity: 1 },
      { id: 'c', opacity: 1 }
    ]
    applyLayerOpacity(tileSources, [layer('b', false, 1), layer('a', true, 0.5)])
    expect(tileSources.map((t) => t.opacity)).toEqual([0.5, 0, 1])
  })
})
