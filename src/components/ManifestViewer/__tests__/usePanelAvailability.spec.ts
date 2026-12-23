import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, type EffectScope } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import {
  cookbookManifest,
  O3859_MANIFEST,
  PER_CANVAS_MANIFEST
} from '@/__tests__/createTestVault.ts'
import { useTestVault } from '@/__tests__/storeVault.ts'
import { isAvailable as layersAvailable } from '../panels/layers/content.ts'
import { isAvailable as transliterationAvailable } from '../panels/transliteration/content.ts'
import { isAvailable as translationAvailable } from '../panels/translation/content.ts'

vi.mock('@/lib/useVault.ts', async () => ({
  useVault: (await import('@/__tests__/storeVault.ts')).useStoreVault
}))

const { useViewerState } = await import('@/stores/viewerState.ts')
const { usePanelAvailability } = await import('../usePanelAvailability.ts')

const BOOK = cookbookManifest('0009-book-1')
const CONTENT_PANELS = ['layers', 'transliteration', 'translation']

type Store = {
  nextCanvas: () => void
  previousCanvas: () => void
  initPanelStates: (states: ReturnType<typeof panelDefaults>) => void
  loadManifest: (id: string) => Promise<void>
  annotationsLoading: boolean
  panelIsEnabled: (id: string) => boolean
  panelIsVisible: (id: string) => boolean
}

let storeCount = 0
let scope: EffectScope

const panelDefaults = () =>
  ['layers', 'transliteration', 'translation', 'metadata'].map((id) => ({
    id,
    enabled: true,
    visible: true,
    optionsVisible: false
  }))

// like ManifestViewer's setup: the store (kept when it already exists), its panel defaults, the check
const createViewer = (storeId = `availability-store-${++storeCount}`): Store => {
  const store = useViewerState(storeId, panelDefaults()) as Store
  store.initPanelStates(panelDefaults())
  scope = effectScope()
  scope.run(() =>
    usePanelAvailability(store, [
      { id: 'layers', isAvailable: layersAvailable },
      { id: 'transliteration', isAvailable: transliterationAvailable },
      { id: 'translation', isAvailable: translationAvailable },
      { id: 'metadata' }
    ])
  )
  return store
}

// waits for the annotations of the current canvas and the availability check after them
const settle = async (store: Store) => {
  await nextTick() // the store's watchers start loading the annotations
  await vi.waitFor(() => expect(store.annotationsLoading).toBe(false))
  await nextTick() // the availability check runs after the store's watchers
}

const load = async (store: Store, manifestId: string) => {
  await store.loadManifest(manifestId)
  await settle(store)
}

beforeEach(() => {
  setActivePinia(createPinia())
  // the store logs a lot while verbose is on (its default)
  vi.spyOn(console, 'log').mockImplementation(() => {})
  useTestVault()
})

afterEach(() => {
  scope.stop()
  vi.restoreAllMocks()
})

describe('usePanelAvailability', () => {
  it('keeps everything available and open on O.3859', async () => {
    const store = createViewer()
    await load(store, O3859_MANIFEST)
    for (const id of [...CONTENT_PANELS, 'metadata']) {
      expect(store.panelIsEnabled(id), id).toBe(true)
      expect(store.panelIsVisible(id), id).toBe(true)
    }
  })

  it("disables and closes the panels cookbook 0009 can't fill", async () => {
    const store = createViewer()
    await load(store, BOOK)
    for (const id of CONTENT_PANELS) {
      expect(store.panelIsEnabled(id), id).toBe(false)
      expect(store.panelIsVisible(id), id).toBe(false)
    }
    expect(store.panelIsEnabled('metadata')).toBe(true)
    expect(store.panelIsVisible('metadata')).toBe(true)
  })

  it('does not reopen closed panels', async () => {
    const store = createViewer()
    await load(store, BOOK)
    await load(store, O3859_MANIFEST)
    for (const id of CONTENT_PANELS) {
      expect(store.panelIsEnabled(id), id).toBe(true)
      expect(store.panelIsVisible(id), id).toBe(false)
    }
  })

  it('keeps Transliteration open when the manifest is loaded again', async () => {
    const store = createViewer()
    await load(store, O3859_MANIFEST)
    await load(store, O3859_MANIFEST)
    expect(store.panelIsVisible('transliteration')).toBe(true)
  })

  it("doesn't check the previous manifest when the viewer is mounted again on the same store", async () => {
    const first = createViewer('remounted-store')
    await load(first, BOOK)
    scope.stop()

    const store = createViewer('remounted-store')
    await nextTick()
    expect(store.panelIsVisible('transliteration')).toBe(true)
    await load(store, O3859_MANIFEST)
    expect(store.panelIsVisible('transliteration')).toBe(true)
  })

  it('follows the current canvas while paging, and keeps a closed panel closed', async () => {
    const store = createViewer()
    await load(store, PER_CANVAS_MANIFEST)
    expect(store.panelIsEnabled('transliteration')).toBe(true)
    expect(store.panelIsVisible('transliteration')).toBe(true)

    store.nextCanvas()
    await settle(store)
    expect(store.panelIsEnabled('transliteration')).toBe(false)
    expect(store.panelIsVisible('transliteration')).toBe(false)

    store.previousCanvas()
    await settle(store)
    expect(store.panelIsEnabled('transliteration')).toBe(true)
    expect(store.panelIsVisible('transliteration')).toBe(false)
  })
})
