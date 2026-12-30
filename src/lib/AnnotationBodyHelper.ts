import { getClosestLanguage } from '@iiif/helpers'
import { ensureArray } from '@/lib/ArrayHelper.ts'
import { detectHtml } from '@/lib/HtmlUtility.ts'

/** A textual body to show. `value` is not sanitized: HTML (`html: true`) goes through HtmlUtility. */
export type TextualBodyText = {
  value: string
  html: boolean
  language?: string
  purpose?: string
}

type Body = {
  type?: string
  value?: unknown
  format?: string
  language?: string | string[]
  purpose?: string | string[]
  items?: unknown
}

// bodies that only group other bodies
const GROUPS = ['Choice', 'List', 'Composite', 'Independents']

const flatten = (bodies: unknown[]): Body[] =>
  bodies.flatMap((body) => {
    if (!body || typeof body !== 'object') return [] // a plain URL: an external body, not fetched
    const b = body as Body
    if (b.type && GROUPS.includes(b.type)) return flatten(ensureArray(b.items as unknown[]))
    return [b]
  })

const toText = (body: Body): TextualBodyText => {
  const value = body.value as string
  // a declared format wins: ATF in a text/plain body uses angle brackets (<<ta>>) that look like HTML
  const html = body.format ? body.format === 'text/html' : detectHtml(value)
  const text: TextualBodyText = { value, html }
  const language = ensureArray(body.language)[0]
  if (language) text.language = language
  const purpose = ensureArray(body.purpose)[0]
  if (purpose) text.purpose = purpose
  return text
}

/**
 * The textual bodies of an annotation, including those inside a Choice or List. Bodies with a
 * language are only shown in the language closest to `language` (or the first one when none is
 * close); bodies without a language are always shown.
 */
export function getTextualBodies(annotation: unknown, language: string): TextualBodyText[] {
  const body = (annotation as { body?: unknown } | null | undefined)?.body
  if (body == null) return []

  const texts = flatten(ensureArray(body as unknown[]))
    .filter((b) => b.type === 'TextualBody' && typeof b.value === 'string' && b.value !== '')
    .map(toText)

  const languages = [...new Set(texts.flatMap((t) => (t.language ? [t.language] : [])))]
  if (languages.length === 0) return texts

  const chosen = getClosestLanguage(language, languages) ?? languages[0]
  return texts.filter((t) => !t.language || t.language === chosen)
}
