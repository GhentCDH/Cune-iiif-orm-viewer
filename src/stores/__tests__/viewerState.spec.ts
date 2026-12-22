import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { Vault } from '@iiif/helpers/vault'
import {
  createTestVault,
  FIXTURES,
  O3859_MANIFEST,
  readFixture,
  SYNTHETIC_MANIFEST,
  syntheticId
} from '@/__tests__/createTestVault.ts'

// The store takes the app's singleton vault when its module loads. This proxy hands it the vault
// of the current test instead.
const holder = vi.hoisted(() => ({ vault: null as unknown as object }))
vi.mock('@/lib/useVault.ts', () => ({
  useVault: () =>
    new Proxy(
      {},
      {
        get: (_, key) => {
          const value = Reflect.get(holder.vault, key)
          return typeof value === 'function' ? value.bind(holder.vault) : value
        }
      }
    )
}))

const { useViewerState } = await import('@/stores/viewerState.ts')

const O3859_PAGE = (name: string) =>
  `https://iiif.ghentcdh.ugent.be/iiif/manifests/cune-iiif-orm:sde:O.3859/annotation-page/O.3859-${name}.json`
const C1 = syntheticId('canvas/c1')
const C2 = syntheticId('canvas/c2')
const C2_PAGE = syntheticId('page/c2.json')

type Store = {
  annotations: { id: string }[]
  canvasAnnotations: { id: string }[]
  annotationsLoading: boolean
  annotationPageIds: string[]
  canvasId: string | null
  loadManifest: (id: string) => Promise<void>
  setCanvasId: (id: string) => void
}

const ids = (store: Store) => store.annotations.map((a) => a.id)

let storeCount = 0
const createStore = (): Store => useViewerState(`test-store-${++storeCount}`) as Store

const useTestVault = (vault?: Vault) => {
  const testVault = vault ? { vault, fetched: [] as string[] } : createTestVault()
  holder.vault = testVault.vault
  return testVault
}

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
