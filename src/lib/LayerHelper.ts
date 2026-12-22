import type { Layer } from '@/components/ManifestViewer/types.ts'

/**
 * Sets each tile source's opacity from the layer with the same id: the layer's opacity when it is
 * enabled, 0 when it is not. A tile source without a layer (a canvas without a Choice) keeps its
 * own opacity.
 */
export const applyLayerOpacity = (
  tileSources: { id?: string; opacity?: number }[],
  layers: Layer[]
): void => {
  for (const tileSource of tileSources) {
    const layer = layers.find((l) => l.id === tileSource.id)
    if (!layer) continue
    tileSource.opacity = layer.enabled ? (layer.opacity ?? 1) : 0
  }
}
