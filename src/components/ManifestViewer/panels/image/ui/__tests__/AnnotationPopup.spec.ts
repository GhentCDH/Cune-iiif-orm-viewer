import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import AnnotationPopup from '../AnnotationPopup.vue'
import type { TextualBodyText } from '@/lib/AnnotationBodyHelper.ts'

const mountPopup = (bodies: TextualBodyText[]) => mount(AnnotationPopup, { props: { bodies } })

describe('AnnotationPopup', () => {
  it('shows each body as a line', () => {
    const lines = mountPopup([
      { value: 'first', html: false },
      { value: 'second', html: false }
    ]).findAll('.annotation-popup__body')
    expect(lines.map((line) => line.text())).toEqual(['first', 'second'])
  })

  it('sanitizes an HTML body', () => {
    const html = mountPopup([{ value: '<p>ok<script>x()</script></p>', html: true }]).html()
    expect(html).toContain('<p>ok</p>')
    expect(html).not.toContain('script')
  })

  it('escapes a plain body', () => {
    const body = mountPopup([{ value: '<b>x</b>', html: false }]).find('.annotation-popup__body')
    expect(body.find('b').exists()).toBe(false)
    expect(body.text()).toBe('<b>x</b>')
  })

  it('renders nothing without bodies', () => {
    expect(mountPopup([]).find('.annotation-popup').exists()).toBe(false)
  })
})
