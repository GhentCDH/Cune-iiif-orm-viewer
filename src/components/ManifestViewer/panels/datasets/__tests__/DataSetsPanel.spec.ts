import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { reactive } from 'vue'
import PrimeVue from 'primevue/config'
import DataSetsPanel from '../DataSetsPanel.vue'

// A plain reactive stand-in for the store: these tests check the panel's wiring, the link logic
// itself is tested in src/lib/__tests__/LinkedResources.spec.ts.
const state = reactive({
  isReady: true,
  manifestLoaded: true,
  language: 'en',
  manifest: null as unknown,
  canvas: null as unknown,
  images: [] as string[],
  annotationPageIds: [] as string[],
  annotationsLoading: false,
  setPanelVisibility: vi.fn(),
  disablePanel: vi.fn()
})
vi.mock('@/stores/viewerState', () => ({ useViewerState: () => state }))

const objects: Record<string, unknown> = {}
vi.mock('@/lib/useVault.ts', () => ({
  useVault: () => ({ getObject: (id: string) => objects[id] })
}))

const render = () =>
  mount(DataSetsPanel, {
    props: { panelId: 'data', title: 'Data sets' },
    global: {
      plugins: [PrimeVue],
      stubs: { ViewerPanel: { template: '<div><slot /></div>' } }
    }
  })

const sections = (wrapper: ReturnType<typeof render>) =>
  wrapper.findAll('section h2').map((heading) => heading.text())

describe('DataSetsPanel', () => {
  beforeEach(() => {
    Object.assign(state, {
      manifest: {
        rendering: [{ id: 'https://x/book.pdf', type: 'Text', label: { en: ['PDF'] } }],
        seeAlso: [{ id: 'https://x/mods.xml', type: 'Dataset', label: { en: ['MODS'] } }]
      },
      canvas: null,
      images: ['https://x/full.jpg'],
      annotationPageIds: ['https://x/pages/p1.json'],
      annotationsLoading: false
    })
    objects['https://x/full.jpg'] = { id: 'https://x/full.jpg', format: 'image/jpeg' }
    state.setPanelVisibility.mockReset()
  })

  it('lists downloads, images, annotation pages and data, in that order, as download links', () => {
    const wrapper = render()
    expect(sections(wrapper)).toEqual(['Downloads', 'Images', 'Annotations', 'Data'])
    expect(wrapper.findAll('a').map((a) => [a.text(), a.attributes('download')])).toEqual([
      ['PDF', ''],
      ['Image 1', ''],
      ['p1.json', ''],
      ['MODS', '']
    ])
    expect(wrapper.find('.data-sets-panel__rights').exists()).toBe(false)
  })

  it("hides annotation pages while annotations load, so the previous canvas's pages are not offered", async () => {
    const wrapper = render()
    state.annotationsLoading = true
    await wrapper.vm.$nextTick()
    expect(sections(wrapper)).toEqual(['Downloads', 'Images', 'Data'])
  })

  it('opens the info panel from the rights notice', async () => {
    state.canvas = { rights: 'http://rightsstatements.org/vocab/InC/1.0/' }
    const wrapper = render()
    const button = wrapper.find('.data-sets-panel__rights button')
    // the visible label is part of the accessible name (WCAG 2.5.3)
    expect(button.text()).toBe('Open Info panel')
    expect(button.attributes('aria-label')).toBe('Open Info panel for rights and attribution')
    await button.trigger('click')
    expect(state.setPanelVisibility).toHaveBeenCalledWith('metadata', true)
  })

  it('says so when there is nothing to download', () => {
    Object.assign(state, { manifest: {}, images: [], annotationPageIds: [] })
    expect(render().text()).toContain('Nothing to download for this canvas.')
  })
})
