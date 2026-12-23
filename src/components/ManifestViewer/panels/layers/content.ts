import type { PanelAvailability } from '@/components/ManifestViewer/types'

// the layers are the items of the current canvas's painting Choice
export const isAvailable: PanelAvailability = (state) => state.hasLayers
