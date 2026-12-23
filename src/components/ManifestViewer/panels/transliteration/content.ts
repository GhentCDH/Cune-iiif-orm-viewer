import type { Annotation } from '@iiif/parser/presentation-3/types'
import type { PanelAvailability } from '@/components/ManifestViewer/types'
import { ensureArray } from '@/lib/ArrayHelper'

export type TransliterationItem = {
  id: string
  text: string
}

type AnnotationBody = {
  type?: string
  value?: unknown
  format?: string
  purpose?: string
}

const isTransliterationBody = (body: AnnotationBody): boolean =>
  body.purpose === 'transliterating' && body.format === 'text/x-atf' && body.type === 'TextualBody'

/**
 * The ATF transliterations among the annotations: a `describing` annotation (motivation as an
 * array) with a `TextualBody` of purpose `transliterating` and format `text/x-atf`.
 */
export const getTransliterations = (annotations: Annotation[]): TransliterationItem[] =>
  annotations.reduce((acc: TransliterationItem[], a: Annotation) => {
    if (!Array.isArray(a.motivation) || !a.motivation.includes('describing')) return acc

    const body = ensureArray(a.body as AnnotationBody | AnnotationBody[]).find(
      isTransliterationBody
    )
    if (body?.value) acc.push({ id: a.id as string, text: body.value as string })
    return acc
  }, [])

export const isAvailable: PanelAvailability = (state) =>
  getTransliterations(state.annotations).length > 0
