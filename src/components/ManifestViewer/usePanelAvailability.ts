import { watch } from 'vue'
import type { PanelAvailabilityState, ViewerPanel } from '@/components/ManifestViewer/types'

type AvailabilityPanel = Pick<ViewerPanel, 'id' | 'isAvailable'>

/**
 * Keeps the store's per-panel availability in step with the current canvas. Each panel decides
 * for itself through its `isAvailable`; panels without one are left alone. A panel that stops being
 * available is closed, and stays closed when its content comes back.
 */
export const usePanelAvailability = (
  // the store is untyped (useViewerState returns any)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  viewerState: any,
  panels: AvailabilityPanel[]
): void => {
  const checked = panels.filter((panel) => panel.isAvailable)

  watch(
    (): boolean[] | null => {
      // only once the canvas's data has loaded, or a panel would be closed for good on half the data
      if (!viewerState.isReady || viewerState.annotationsLoading) return null
      const state: PanelAvailabilityState = {
        hasLayers: viewerState.hasLayers,
        annotations: viewerState.annotations
      }
      return checked.map((panel) => panel.isAvailable!(state))
    },
    (availability) => {
      if (!availability) return
      checked.forEach((panel, index) => {
        const available = availability[index] ?? true
        if (!available && viewerState.panelIsAvailable(panel.id)) {
          viewerState.setPanelVisibility(panel.id, false)
        }
        viewerState.setPanelAvailable(panel.id, available)
      })
    },
    // 'post': run after the store's own watchers. When a manifest loads, its canvas is set before the
    // annotation watchers have marked the annotations as loading; checking in between would see a
    // canvas without annotations.
    // Not immediate: the store may outlive an earlier viewer, and at setup it still holds that
    // viewer's manifest. The viewer loads its own manifest next, which triggers the first check.
    { flush: 'post' }
  )
}
