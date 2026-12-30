import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { Vault } from '@iiif/helpers/vault'
import {
  FIXTURES,
  cookbookManifest,
  O3859_MANIFEST,
  readFixture,
  SYNTHETIC_MANIFEST,
  syntheticId
} from '@/__tests__/createTestVault.ts'
import { useTestVault } from '@/__tests__/storeVault.ts'

vi.mock('@/lib/useVault.ts', async () => ({
  useVault: (await import('@/__tests__/storeVault.ts')).useStoreVault
}))

const { useViewerState } = await import('@/stores/viewerState.ts')

const O3859_PAGE = (name: string) =>
  `https://iiif.ghentcdh.ugent.be/iiif/manifests/cune-iiif-orm:sde:O.3859/annotation-page/O.3859-${name}.json`
const C1 = syntheticId('canvas/c1')
const C2 = syntheticId('canvas/c2')
const C2_PAGE = syntheticId('page/c2.json')
const BOOK = cookbookManifest('0009-book-1')
const page = (n: number) => `https://iiif.io/api/cookbook/recipe/0009-book-1/canvas/p${n}`
const INDIVIDUALS = 'https://iiif.io/api/cookbook/recipe/0011-book-3-behavior/manifest-individuals.json'
const view = (n: number) => `https://iiif.io/api/cookbook/recipe/0011-book-3-behavior/canvas/v${n}`

type Store = {
  annotations: { id: string }[]
  canvasAnnotations: { id: string }[]
  annotationsLoading: boolean
  annotationPageIds: string[]
  canvasId: string | null
  manifestId: string | null
  manifestLoaded: boolean
  loadManifest: (id: string) => Promise<void>
  setCanvasId: (id: string) => void
  canvasIds: string[]
  canvasIndex: number
  canvasCount: number
  hasPreviousCanvas: boolean
  hasNextCanvas: boolean
  previousCanvasId: string | null
  nextCanvasId: string | null
  previousCanvas: () => void
  nextCanvas: () => void
  goToCanvas: (id: string) => void
  viewPort: { center: { x: number | null; y: number | null }; zoom: number | null; rotation: number }
  setZoom: (zoom: number) => void
  setRotation: (rotation: number) => void
  setCenter: (x: number, y: number) => void
  layerPreset: unknown
  setLayerPreset: (preset: { id: string; label: string; layerStates: [] }) => void
  hoveredAnnotationIds: string[]
  setHoveredAnnotationIds: (ids: string[]) => void
  selectedAnnotationIds: string[]
  showAnnotations: boolean
  atfLevel: string
}

const ids = (store: Store) => store.annotations.map((a) => a.id)

let storeCount = 0
const createStore = (): Store => useViewerState(`test-store-${++storeCount}`) as Store

beforeEach(() => {
  setActivePinia(createPinia())
  // the store logs a lot while verbose is on (its default)
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('viewerState annotations', () => {
  it('loads the canvas annotations of O.3859', async () => {
    useTestVault()
    const store = createStore()
    await store.loadManifest(O3859_MANIFEST)
    await vi.waitFor(() => expect(store.annotations).toHaveLength(326))
    expect(store.annotationsLoading).toBe(false)
    expect(store.annotationPageIds).toEqual([
      O3859_PAGE('layer-presets'),
      O3859_PAGE('translations'),
      O3859_PAGE('transliterations'),
      O3859_PAGE('signs')
    ])
  })

  it('keeps the canvas array itself as annotations when there are no manifest annotations', async () => {
    useTestVault()
    const store = createStore()
    await store.loadManifest(O3859_MANIFEST)
    await vi.waitFor(() => expect(store.annotations).toHaveLength(326))
    expect(store.annotations).toBe(store.canvasAnnotations)
  })

  it('adds the manifest annotations that target the current canvas', async () => {
    useTestVault()
    const store = createStore()
    await store.loadManifest(SYNTHETIC_MANIFEST)
    await vi.waitFor(() => expect(store.annotations).toHaveLength(2))
    expect(store.canvasId).toBe(C1)
    expect(ids(store)).toEqual([
      syntheticId('annotation/c1-canvas-page'),
      syntheticId('annotation/manifest-page-c1')
    ])
    expect(store.annotationPageIds).toEqual([])
  })

  it('keeps the manifest annotations and fetches nothing again when switching canvas', async () => {
    const { fetched } = useTestVault()
    const store = createStore()
    await store.loadManifest(SYNTHETIC_MANIFEST)
    await vi.waitFor(() => expect(store.annotations).toHaveLength(2))

    store.setCanvasId(C2)
    await vi.waitFor(() =>
      expect(ids(store)).toEqual([
        syntheticId('annotation/c2-canvas-page'),
        syntheticId('annotation/manifest-page-c2')
      ])
    )
    expect(store.annotationPageIds).toEqual([C2_PAGE])

    store.setCanvasId(C1)
    await vi.waitFor(() => expect(store.annotations).toHaveLength(2))
    store.setCanvasId(C2)
    await vi.waitFor(() => expect(store.annotations).toHaveLength(2))
    expect(ids(store)).toContain(syntheticId('annotation/c2-canvas-page'))

    expect(fetched).toEqual([SYNTHETIC_MANIFEST, C2_PAGE])
  })

  it('drops the result of a canvas that is no longer current', async () => {
    // a vault whose fetch of the c2 page waits until the test releases it
    let releaseC2Page = () => {}
    const c2PageReleased = new Promise<void>((resolve) => (releaseC2Page = resolve))
    const vault = new Vault({
      customFetcher: async (url: string) => {
        if (url === C2_PAGE) await c2PageReleased
        return readFixture(FIXTURES[url]!)
      }
    })
    useTestVault(vault)
    const store = createStore()
    await store.loadManifest(SYNTHETIC_MANIFEST)
    await vi.waitFor(() => expect(store.annotations).toHaveLength(2))

    store.setCanvasId(C2)
    await vi.waitFor(() => expect(store.annotationsLoading).toBe(true))
    store.setCanvasId(C1)
    await nextTick()
    releaseC2Page()
    await vi.waitFor(() => expect(store.annotationsLoading).toBe(false))
    // let the c2 load finish as well
    await new Promise((resolve) => setTimeout(resolve, 10))

    expect(store.canvasId).toBe(C1)
    expect(ids(store)).toEqual([
      syntheticId('annotation/c1-canvas-page'),
      syntheticId('annotation/manifest-page-c1')
    ])
    expect(store.annotationPageIds).toEqual([])
  })
})

describe('viewerState manifest loading', () => {
  // a vault whose fetch of O.3859's manifest waits until the test releases it, then fails or not
  const createSlowO3859Vault = (fail = false) => {
    let release = () => {}
    const released = new Promise<void>((resolve) => (release = resolve))
    const vault = new Vault({
      customFetcher: async (url: string) => {
        if (url === O3859_MANIFEST) {
          await released
          if (fail) throw new Error('network down')
        }
        return readFixture(FIXTURES[url]!)
      }
    })
    return { vault, release }
  }

  it('ignores a manifest load that a newer one replaced', async () => {
    const { vault, release } = createSlowO3859Vault()
    useTestVault(vault)
    const store = createStore()
    const first = store.loadManifest(O3859_MANIFEST)
    await store.loadManifest(BOOK)
    release()
    await first

    expect(store.manifestId).toBe(BOOK)
    expect(store.canvasId).toBe(page(1))
  })

  it("doesn't let a replaced load that fails reset the newer manifest", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { vault, release } = createSlowO3859Vault(true)
    useTestVault(vault)
    const store = createStore()
    const first = store.loadManifest(O3859_MANIFEST)
    await store.loadManifest(BOOK)
    release()
    await first

    expect(store.manifestId).toBe(BOOK)
    expect(store.manifestLoaded).toBe(true)
  })
})

describe('viewerState canvas navigation', () => {
  // zoom null: not set yet, so the image viewer opens at its home view (the whole image)
  const INITIAL_VIEWPORT = { center: { x: null, y: null }, zoom: null, rotation: 0 }

  it('starts without a zoom, so the image opens at its home view', () => {
    useTestVault()
    expect(createStore().viewPort).toEqual(INITIAL_VIEWPORT)
  })

  it('reads the canvas sequence of a multi-canvas manifest', async () => {
    useTestVault()
    const store = createStore()
    await store.loadManifest(BOOK)
    expect(store.canvasIds).toEqual([1, 2, 3, 4, 5].map(page))
    expect(store.canvasId).toBe(page(1))
    expect(store.canvasIndex).toBe(0)
    expect(store.canvasCount).toBe(5)
    expect(store.hasPreviousCanvas).toBe(false)
    expect(store.hasNextCanvas).toBe(true)
    expect(store.previousCanvasId).toBeNull()
    expect(store.nextCanvasId).toBe(page(2))
  })

  it('moves to the next and previous canvas and stops at the ends', async () => {
    useTestVault()
    const store = createStore()
    await store.loadManifest(BOOK)
    for (let i = 0; i < 4; i++) store.nextCanvas()
    expect(store.canvasId).toBe(page(5))
    expect(store.canvasIndex).toBe(4)
    expect(store.hasNextCanvas).toBe(false)
    expect(store.nextCanvasId).toBeNull()

    store.nextCanvas()
    expect(store.canvasId).toBe(page(5))

    store.previousCanvas()
    expect(store.canvasId).toBe(page(4))
    expect(store.hasPreviousCanvas).toBe(true)
    expect(store.previousCanvasId).toBe(page(3))
  })

  it('goes to a canvas of the sequence and ignores unknown ids', async () => {
    useTestVault()
    const store = createStore()
    await store.loadManifest(INDIVIDUALS)
    expect(store.canvasIds).toEqual([1, 2, 3, 4].map(view))

    store.goToCanvas(view(3))
    expect(store.canvasId).toBe(view(3))
    expect(store.canvasIndex).toBe(2)

    store.setZoom(2)
    store.goToCanvas('https://example.org/unknown')
    expect(store.canvasId).toBe(view(3))
    expect(store.viewPort.zoom).toBe(2)
  })

  it('has no previous or next canvas in a single-canvas manifest', async () => {
    useTestVault()
    const store = createStore()
    await store.loadManifest(O3859_MANIFEST)
    expect(store.canvasCount).toBe(1)
    expect(store.canvasIndex).toBe(0)
    expect(store.hasPreviousCanvas).toBe(false)
    expect(store.hasNextCanvas).toBe(false)
  })

  it('resets the canvas state and keeps the preferences when the canvas changes', async () => {
    useTestVault()
    const store = createStore()
    await store.loadManifest(BOOK)
    store.setZoom(3)
    store.setRotation(90)
    store.setCenter(1, 2)
    store.setLayerPreset({ id: 'preset', label: 'Preset', layerStates: [] })
    store.setHoveredAnnotationIds(['x'])
    store.selectedAnnotationIds = ['y']
    store.showAnnotations = false
    store.atfLevel = 'line'

    store.nextCanvas()

    expect(store.viewPort).toEqual(INITIAL_VIEWPORT)
    expect(store.layerPreset).toBeNull()
    expect(store.hoveredAnnotationIds).toEqual([])
    expect(store.selectedAnnotationIds).toEqual([])
    expect(store.showAnnotations).toBe(false)
    expect(store.atfLevel).toBe('line')
  })

  it('starts a newly opened manifest with a fresh viewport', async () => {
    useTestVault()
    const store = createStore()
    await store.loadManifest(BOOK)
    store.setZoom(3)
    store.setRotation(180)
    await store.loadManifest(INDIVIDUALS)
    expect(store.canvasId).toBe(view(1))
    expect(store.viewPort).toEqual(INITIAL_VIEWPORT)
  })
})

describe('viewerState panel state', () => {
  type PanelStore = {
    panels: Record<string, unknown>
    panelIsAvailable: (id: string) => boolean
    panelIsEnabled: (id: string) => boolean
    panelIsVisible: (id: string) => boolean
    setPanelAvailable: (id: string, available: boolean) => void
    enablePanel: (id: string) => void
    disablePanel: (id: string) => void
  }
  const createPanelStore = (): PanelStore =>
    useViewerState(`test-store-${++storeCount}`, [
      { id: 'p', enabled: true, visible: true, optionsVisible: false }
    ]) as PanelStore

  it('counts a panel without availability as available', () => {
    const store = createPanelStore()
    expect(store.panelIsAvailable('p')).toBe(true)
    expect(store.panelIsEnabled('p')).toBe(true)
  })

  it('disables an unavailable panel', () => {
    const store = createPanelStore()
    store.setPanelAvailable('p', false)
    expect(store.panelIsAvailable('p')).toBe(false)
    expect(store.panelIsEnabled('p')).toBe(false)
  })

  it("keeps a host's disablePanel", () => {
    const store = createPanelStore()
    store.setPanelAvailable('p', true)
    store.disablePanel('p')
    expect(store.panelIsEnabled('p')).toBe(false)
    store.enablePanel('p')
    expect(store.panelIsEnabled('p')).toBe(true)
  })

  it('closes a panel the host disables, and keeps it closed when enabled again', () => {
    const store = createPanelStore()
    store.disablePanel('p')
    expect(store.panelIsVisible('p')).toBe(false)
    store.enablePanel('p')
    expect(store.panelIsVisible('p')).toBe(false)
  })

  it('ignores unknown panels', () => {
    const store = createPanelStore()
    expect(() => store.setPanelAvailable('nope', false)).not.toThrow()
    expect(store.panels).not.toHaveProperty('nope')
  })
})
