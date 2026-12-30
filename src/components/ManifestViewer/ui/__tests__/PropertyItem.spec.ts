import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import PropertyItem from '../PropertyItem.vue'

describe('PropertyItem', () => {
  it('renders the label as dt and one block per value', () => {
    const wrapper = mount(PropertyItem, { props: { label: 'Creator', values: ['a', '<i>b</i>'] } })
    expect(wrapper.find('dt').text()).toBe('Creator')
    const values = wrapper.findAll('dd > div')
    expect(values).toHaveLength(2)
    expect(values[0]!.text()).toBe('a')
    expect(values[1]!.html()).toContain('<i>b</i>')
  })

  it("mutes the label with the theme's muted text color, not opacity", () => {
    const wrapper = mount(PropertyItem, { props: { label: 'Creator', values: ['a'] } })
    const label = wrapper.find('dt span').classes()
    expect(label).toContain('text-(--p-text-muted-color)')
    expect(label).not.toContain('opacity-60')
    expect(wrapper.find('dd').classes()).not.toContain('text-(--p-text-muted-color)')
  })

  it('renders the default slot when there are no values', () => {
    const wrapper = mount(PropertyItem, {
      props: { label: 'Rights' },
      slots: { default: '<a href="https://x/">link</a>' }
    })
    expect(wrapper.find('dd a').attributes('href')).toBe('https://x/')
  })
})
