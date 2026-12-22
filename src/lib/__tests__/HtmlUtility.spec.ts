import { describe, expect, it } from 'vitest'
import DOMPurify from 'dompurify'
import {
  detectHtml,
  isHttpUrl,
  nl2br,
  sanitizeHtml,
  sanitizeRichHtml
} from '@/lib/HtmlUtility.ts'

describe('detectHtml', () => {
  it('is true only when the text starts with < and ends with >', () => {
    expect(detectHtml('<p>Tablet</p>')).toBe(true)
    expect(detectHtml('<b>bold</b> text')).toBe(false)
    expect(detectHtml('plain text')).toBe(false)
    expect(detectHtml(' <p>leading space</p>')).toBe(false)
    expect(detectHtml('')).toBe(false)
    expect(detectHtml(null)).toBe(false)
    expect(detectHtml(undefined)).toBe(false)
  })
})

describe('sanitizeHtml', () => {
  it('removes scripts and event handlers', () => {
    const html = sanitizeHtml('<p onclick="alert(1)">Hi<script>alert(1)</script></p>')
    expect(html).toBe('<p>Hi</p>')
  })

  it('keeps links and images with allowed attributes', () => {
    expect(sanitizeHtml('<a href="https://example.org" title="t">link</a>')).toBe(
      '<a href="https://example.org" title="t">link</a>'
    )
    expect(sanitizeHtml('<img src="https://example.org/a.jpg" alt="a">')).toBe(
      '<img src="https://example.org/a.jpg" alt="a">'
    )
  })

  it('drops javascript: urls and tags outside the IIIF set', () => {
    expect(sanitizeHtml('<a href="javascript:alert(1)">x</a>')).toBe('<a>x</a>')
    // nested disallowed tags go too (happy-dom gets this wrong, hence jsdom)
    expect(sanitizeHtml('<div><h1>Title</h1></div>')).toBe('Title')
    expect(sanitizeHtml('<table><tr><td>cell</td></tr></table>')).toBe('cell')
  })
})

describe('sanitizeRichHtml', () => {
  it('keeps structural tags but still strips scripts', () => {
    expect(sanitizeRichHtml('<div><h1>Title</h1><script>x</script></div>')).toBe(
      '<div><h1>Title</h1></div>'
    )
  })

  it('keeps table spans and media attributes that are not urls', () => {
    expect(sanitizeRichHtml('<table><tr><td colspan="2" rowspan="3">c</td></tr></table>')).toBe(
      '<table><tbody><tr><td colspan="2" rowspan="3">c</td></tr></tbody></table>'
    )
    const video =
      '<video controls="" preload="none" poster="https://example.org/p.jpg">' +
      '<source src="https://example.org/v.mp4" type="video/mp4"></video>'
    expect(sanitizeRichHtml(video)).toBe(video)
  })
})

describe('nl2br', () => {
  it('turns newlines into <br />', () => {
    expect(nl2br('a\nb')).toBe('a<br />b')
    expect(nl2br(null)).toBe('')
  })
})

describe.each([
  ['sanitizeHtml', sanitizeHtml],
  ['sanitizeRichHtml', sanitizeRichHtml]
])('%s url filtering', (_, sanitize) => {
  it('removes javascript: and data: urls that end in mailto:', () => {
    expect(sanitize('<a href="javascript:alert(1)//mailto:x">x</a>')).toBe('<a>x</a>')
    expect(sanitize('<a href="data:text/html,x//mailto:x">x</a>')).toBe('<a>x</a>')
  })

  it('keeps http(s) and mailto links', () => {
    expect(sanitize('<a href="https://example.org/a">x</a>')).toBe(
      '<a href="https://example.org/a">x</a>'
    )
    expect(sanitize('<a href="http://example.org">x</a>')).toBe(
      '<a href="http://example.org">x</a>'
    )
    expect(sanitize('<a href="mailto:info@example.org">x</a>')).toBe(
      '<a href="mailto:info@example.org">x</a>'
    )
  })
})

describe.each([
  ['sanitizeHtml', sanitizeHtml],
  ['sanitizeRichHtml', sanitizeRichHtml]
])('%s link targets', (_, sanitize) => {
  it('keeps target="_blank" and other targets', () => {
    expect(sanitize('<a href="https://example.org" target="_blank">x</a>')).toBe(
      '<a href="https://example.org" target="_blank">x</a>'
    )
    expect(sanitize('<a href="https://example.org" target="_self">x</a>')).toBe(
      '<a href="https://example.org" target="_self">x</a>'
    )
  })

  // without rel, browsers treat target="_blank" as noopener; rel="opener" would undo that
  it('removes rel, including rel="opener"', () => {
    expect(sanitize('<a href="https://example.org" target="_blank" rel="opener">x</a>')).toBe(
      '<a href="https://example.org" target="_blank">x</a>'
    )
  })

  it('still removes a javascript: href next to a target', () => {
    expect(sanitize('<a href="javascript:alert(1)" target="_blank">x</a>')).toBe(
      '<a target="_blank">x</a>'
    )
  })
})

// dompurify is a peer dependency, so the host app shares the instance
it("doesn't change DOMPurify's settings for other callers", () => {
  sanitizeRichHtml('<a href="https://example.org" target="_blank">x</a>')
  const strict = { ALLOWED_URI_REGEXP: /^https:/ }
  expect(DOMPurify.sanitize('<a href="https://example.org" target="_blank">x</a>', strict)).toBe(
    '<a href="https://example.org">x</a>'
  )
})

describe('isHttpUrl', () => {
  it('accepts http and https urls', () => {
    expect(isHttpUrl('https://a.b/c')).toBe(true)
    expect(isHttpUrl('http://x')).toBe(true)
    expect(isHttpUrl('HTTPS://A.B/')).toBe(true)
  })

  it('rejects other schemes, relative urls and non-strings', () => {
    expect(isHttpUrl('javascript:alert(1)')).toBe(false)
    expect(isHttpUrl('data:image/png;base64,x')).toBe(false)
    expect(isHttpUrl('mailto:a@b')).toBe(false)
    expect(isHttpUrl('/relative')).toBe(false)
    expect(isHttpUrl('https://a.b/c d')).toBe(false)
    expect(isHttpUrl('')).toBe(false)
    expect(isHttpUrl(null)).toBe(false)
    expect(isHttpUrl(undefined)).toBe(false)
    expect(isHttpUrl(42)).toBe(false)
  })
})
