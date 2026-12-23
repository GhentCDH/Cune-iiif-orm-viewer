import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import PrimeVue from 'primevue/config'
import SidebarToggle from '../SidebarToggle.vue'

const mountToggle = (props: Record<string, unknown> = {}) =>
  mount(SidebarToggle, {
    props: { icon: 'pi pi-check', title: 'Layers', ...props },
    global: { plugins: [PrimeVue] }
  })

describe('SidebarToggle', () => {
  it('emits toggle on a click', async () => {
    const wrapper = mountToggle()
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('toggle')).toEqual([[true]])
  })

  // aria-disabled, not disabled: the button stays focusable, so keyboard and screen-reader users
  // still reach its title, which says why it is disabled
  it('stays focusable but emits nothing when disabled', async () => {
    const wrapper = mountToggle({ disabled: true, title: 'Layers: nothing on this canvas' })
    const button = wrapper.get('button')
    expect(button.attributes('disabled')).toBeUndefined()
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('title')).toBe('Layers: nothing on this canvas')
    await button.trigger('click')
    expect(wrapper.emitted('toggle')).toBeUndefined()
  })

  it('is not aria-disabled when enabled', () => {
    expect(mountToggle().get('button').attributes('aria-disabled')).toBeUndefined()
  })
})
