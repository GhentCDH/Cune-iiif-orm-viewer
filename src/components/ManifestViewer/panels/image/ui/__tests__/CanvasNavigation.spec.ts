import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import PrimeVue from 'primevue/config'
import CanvasNavigation from '../CanvasNavigation.vue'

type Props = { hasPrevious: boolean; hasNext: boolean; previousLabel?: string; nextLabel?: string }

const mountNavigation = (props: Props) =>
  mount(CanvasNavigation, { props, global: { plugins: [PrimeVue] } })

const buttons = (wrapper: ReturnType<typeof mountNavigation>) => {
  const [previous, next] = wrapper.findAll('button')
  return { previous: previous!, next: next! }
}

describe('CanvasNavigation', () => {
  it('names the target canvas in the titles', () => {
    const wrapper = mountNavigation({
      hasPrevious: true,
      hasNext: true,
      previousLabel: 'Blank page',
      nextLabel: 'Title page'
    })
    const { previous, next } = buttons(wrapper)
    expect(previous.attributes('title')).toBe('Previous: Blank page')
    expect(previous.attributes('aria-label')).toBe('Previous: Blank page')
    expect(next.attributes('title')).toBe('Next: Title page')
    expect(next.attributes('aria-label')).toBe('Next: Title page')
  })

  it('falls back to generic titles without labels', () => {
    const { previous, next } = buttons(mountNavigation({ hasPrevious: true, hasNext: true }))
    expect(previous.attributes('title')).toBe('Previous canvas')
    expect(next.attributes('title')).toBe('Next canvas')
  })

  it('disables the buttons that have no target', () => {
    const { previous, next } = buttons(mountNavigation({ hasPrevious: false, hasNext: true }))
    expect(previous.attributes('disabled')).toBeDefined()
    expect(next.attributes('disabled')).toBeUndefined()
  })

  it('emits previous and next on click', async () => {
    const wrapper = mountNavigation({ hasPrevious: true, hasNext: true })
    const { previous, next } = buttons(wrapper)
    await next.trigger('click')
    await previous.trigger('click')
    expect(wrapper.emitted('next')).toHaveLength(1)
    expect(wrapper.emitted('previous')).toHaveLength(1)
  })

  it('emits nothing from a disabled button', async () => {
    const wrapper = mountNavigation({ hasPrevious: true, hasNext: false })
    await buttons(wrapper).next.trigger('click')
    expect(wrapper.emitted('next')).toBeUndefined()
  })

  it('focuses the requested button, or the other one when it is disabled', () => {
    const wrapper = mount(CanvasNavigation, {
      props: { hasPrevious: true, hasNext: false },
      global: { plugins: [PrimeVue] },
      attachTo: document.body
    })
    const { previous } = buttons(wrapper)
    wrapper.vm.focus('next')
    expect(document.activeElement).toBe(previous.element)
    wrapper.unmount()
  })

  it('focuses the button in the direction that was used', () => {
    const wrapper = mount(CanvasNavigation, {
      props: { hasPrevious: true, hasNext: true },
      global: { plugins: [PrimeVue] },
      attachTo: document.body
    })
    wrapper.vm.focus('next')
    expect(document.activeElement).toBe(buttons(wrapper).next.element)
    wrapper.unmount()
  })
})
