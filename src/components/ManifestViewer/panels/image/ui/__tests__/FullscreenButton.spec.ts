import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import PrimeVue from 'primevue/config'
import FullscreenButton from '../FullscreenButton.vue'

const mountButton = (fullscreen: boolean) =>
  mount(FullscreenButton, { props: { fullscreen }, global: { plugins: [PrimeVue] } })

describe('FullscreenButton', () => {
  it('offers to enter fullscreen when not fullscreen', () => {
    const button = mountButton(false).find('button')
    expect(button.attributes('title')).toBe('Fullscreen')
    expect(button.attributes('aria-label')).toBe('Fullscreen')
    expect(button.find('.pi-window-maximize').exists()).toBe(true)
  })

  it('offers to exit fullscreen when fullscreen', () => {
    const button = mountButton(true).find('button')
    expect(button.attributes('title')).toBe('Exit fullscreen')
    expect(button.attributes('aria-label')).toBe('Exit fullscreen')
    expect(button.find('.pi-window-minimize').exists()).toBe(true)
  })

  it('emits toggle on click', async () => {
    const wrapper = mountButton(false)
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('toggle')).toHaveLength(1)
  })
})
