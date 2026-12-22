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
    expect(link.attributes('download')).toBeUndefined()
  })

  it('marks links as downloads when asked', () => {
    const wrapper = mount(ResourceLinks, {
      props: { links: [{ id: 'https://x/y.pdf', label: 'PDF' }], download: true }
    })
    const link = wrapper.find('a')
    expect(link.attributes('download')).toBe('')
    expect(link.attributes('target')).toBe('_blank')
  })

  it('shows the profile as a tooltip', () => {
    const wrapper = mount(ResourceLinks, {
      props: {
        links: [
          { id: 'https://x/mods.xml', label: 'MODS', profile: 'http://www.loc.gov/mods/v3' },
          { id: 'https://x/other', label: 'Other' }
        ]
      }
    })
    const links = wrapper.findAll('a')
    expect(links[0]!.attributes('title')).toBe('Profile: http://www.loc.gov/mods/v3')
    expect(links[1]!.attributes('title')).toBeUndefined()
  })

  it('renders nothing without links', () => {
    const wrapper = mount(ResourceLinks, { props: { links: [] } })
    expect(wrapper.find('ul').exists()).toBe(false)
  })
})
