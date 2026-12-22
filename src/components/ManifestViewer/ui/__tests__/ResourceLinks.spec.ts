import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ResourceLinks from '../ResourceLinks.vue'

describe('ResourceLinks', () => {
  it('links each resource in a new tab, with its format', () => {
    const wrapper = mount(ResourceLinks, {
      props: {
        links: [
          { id: 'https://x/y.pdf', label: 'PDF version', format: 'application/pdf' },
          { id: 'https://x/home', label: 'Home' }
        ]
      }
    })
    const items = wrapper.findAll('li')
    expect(items).toHaveLength(2)
    const link = items[0]!.find('a')
    expect(link.attributes('href')).toBe('https://x/y.pdf')
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toBe('noopener')
    expect(items[0]!.text()).toBe('PDF version (application/pdf)')
    expect(items[1]!.text()).toBe('Home')
  })

  it('renders nothing without links', () => {
    const wrapper = mount(ResourceLinks, { props: { links: [] } })
    expect(wrapper.find('ul').exists()).toBe(false)
  })
})
