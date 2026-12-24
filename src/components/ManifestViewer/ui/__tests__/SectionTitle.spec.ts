import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SectionTitle from '../SectionTitle.vue'

describe('SectionTitle', () => {
  it('renders an h2 by default', () => {
    const wrapper = mount(SectionTitle, { slots: { default: 'Images' } })
    expect(wrapper.find('h2').text()).toBe('Images')
  })

  it('uses a namespaced class, so a host class of the same name cannot leak in', () => {
    const wrapper = mount(SectionTitle, { slots: { default: 'Images' } })
    expect(wrapper.find('h2').classes()).toEqual(['viewer-section-title'])
  })

  it('renders the given level', () => {
    const wrapper = mount(SectionTitle, { props: { level: 3 }, slots: { default: 'Metadata' } })
    expect(wrapper.find('h3').text()).toBe('Metadata')
    expect(wrapper.find('h2').exists()).toBe(false)
  })
})
