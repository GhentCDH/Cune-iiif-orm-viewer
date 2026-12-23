import type { Annotation } from '@iiif/parser/presentation-3/types'
import type { PanelAvailability } from '@/components/ManifestViewer/types'
import { ensureArray } from '@/lib/ArrayHelper'

type AnnotationBody = {
  type?: string
  value?: unknown
  format?: string
  purpose?: string
}

const isTranslationBody = (body: AnnotationBody): boolean =>
  body.purpose === 'translating' && body.format === 'text/plain' && body.type === 'TextualBody'

/**
 * The plain-text translations among the annotations: a `describing` annotation (motivation as an
 * array) with a `TextualBody` of purpose `translating` and format `text/plain`.
 */
export const getTranslations = (annotations: Annotation[]): string[] =>
  annotations.reduce((acc: string[], a: Annotation) => {
    if (!Array.isArray(a.motivation) || !a.motivation.includes('describing')) return acc

    const body = ensureArray(a.body as AnnotationBody | AnnotationBody[]).find(isTranslationBody)
    if (body && 'value' in body) acc.push(body.value as string)
    return acc
  }, [])

export const isAvailable: PanelAvailability = (state) =>
  getTranslations(state.annotations).length > 0
