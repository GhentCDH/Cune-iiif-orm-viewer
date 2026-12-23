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

  it('is a disabled button that emits nothing when disabled', async () => {
    const wrapper = mountToggle({ disabled: true })
    const button = wrapper.get('button')
    expect(button.attributes('disabled')).toBeDefined()
    await button.trigger('click')
    expect(wrapper.emitted('toggle')).toBeUndefined()
  })
})
