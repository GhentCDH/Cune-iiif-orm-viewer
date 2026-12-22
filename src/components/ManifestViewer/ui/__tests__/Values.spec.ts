import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Values from '../Values.vue'

describe('Values', () => {
  it('renders plain text escaped, as text', () => {
    const wrapper = mount(Values, { props: { values: ['a <b>bold</b> claim'] } })
    expect(wrapper.find('b').exists()).toBe(false)
    expect(wrapper.text()).toBe('a <b>bold</b> claim')
  })

  it('renders IIIF HTML values sanitized', () => {
    const wrapper = mount(Values, {
      props: { values: ['<p>Tablet <b>O.3859</b><script>alert(1)</script></p>'] }
    })
    expect(wrapper.html()).toContain('<p>Tablet <b>O.3859</b></p>')
    expect(wrapper.find('script').exists()).toBe(false)
  })

  it('renders one element per value', () => {
    const wrapper = mount(Values, { props: { values: ['one', '<i>two</i>'] } })
    expect(wrapper.findAll('span')).toHaveLength(2)
  })
})
