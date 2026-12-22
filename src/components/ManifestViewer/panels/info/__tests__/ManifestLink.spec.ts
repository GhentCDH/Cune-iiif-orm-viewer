import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import PrimeVue from 'primevue/config'
import ManifestLink from '../ManifestLink.vue'

// The clipboard itself is vueuse's job (jsdom has no Clipboard API); these tests check our wiring.
// The real copy is checked in the browser.
const clipboard = {
  copy: vi.fn(),
  copied: ref(false),
  isSupported: ref(true)
}
vi.mock('@vueuse/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@vueuse/core')>()),
  useClipboard: () => clipboard
}))

const URL = 'https://example.org/iiif/manifest.json'

const render = (url: string) =>
  mount(ManifestLink, { props: { url }, global: { plugins: [PrimeVue] } })

describe('ManifestLink', () => {
  beforeEach(() => {
    clipboard.copy.mockReset()
    clipboard.copied.value = false
    clipboard.isSupported.value = true
  })

  it('links the manifest url in a new tab', () => {
    const wrapper = render(URL)
    expect(wrapper.find('dt').text()).toBe('IIIF manifest')
    const link = wrapper.find('a')
    expect(link.attributes('href')).toBe(URL)
    expect(link.attributes('target')).toBe('_blank')
    expect(link.text()).toBe(URL)
  })

  it('offers no copy button without a clipboard', () => {
    clipboard.isSupported.value = false
    expect(render(URL).find('button').exists()).toBe(false)
  })

  it('copies the url on click and shows that it was copied', async () => {
    const wrapper = render(URL)
    const button = wrapper.find('button')
    expect(button.attributes('aria-label')).toBe('Copy manifest URL')
    expect(button.find('.pi-copy').exists()).toBe(true)
    await button.trigger('click')
    expect(clipboard.copy).toHaveBeenCalledWith(URL)
    clipboard.copied.value = true
    await wrapper.vm.$nextTick()
    expect(wrapper.find('button .pi-check').exists()).toBe(true)
  })

  it('renders nothing for a url that is not http(s)', () => {
    const wrapper = render('javascript:alert(1)')
    expect(wrapper.find('a').exists()).toBe(false)
    expect(wrapper.find('dl').exists()).toBe(false)
  })
})
