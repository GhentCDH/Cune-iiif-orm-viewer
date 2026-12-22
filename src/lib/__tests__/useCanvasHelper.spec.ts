import { describe, expect, it } from 'vitest'
import {
  cookbookManifest,
  createTestVault,
  O3859_CANVAS,
  O3859_MANIFEST
} from '@/__tests__/createTestVault.ts'
import { useCanvasHelper } from '@/lib/useCanvasHelper.ts'

const LAYER = (name: string) =>
  `https://iiif.ghentcdh.ugent.be/iiif/images/cune-iiif-orm:testset:O.3859:O.3859_${name}/full/full/0/default.jpg`

const load = async (manifestUrl: string) => {
  const { vault } = createTestVault()
  const manifest = await vault.loadManifestObject(manifestUrl)
  return {
    canvasIds: manifest?.items.map((canvas) => canvas.id) ?? [],
    helper: useCanvasHelper(vault)
  }
}

describe('useCanvasHelper on a Cune-iiif-orm manifest (O.3859)', () => {
  it('lists every layer of the painting Choice as an image', async () => {
    const { helper } = await load(O3859_MANIFEST)
    const images = helper.getAllImages(O3859_CANVAS)
    expect(images).toHaveLength(11)
    expect(images[0]).toBe(LAYER('Color00'))
    expect(images[10]).toBe(LAYER('Sketch01Soft'))
  })

  it('returns the layers as a single-choice with labels, first one selected', async () => {
    const { helper } = await load(O3859_MANIFEST)
    expect(helper.hasChoices(O3859_CANVAS)).toBe(true)
    const choice = helper.getChoices(O3859_CANVAS)
    expect(choice?.type).toBe('single-choice')
    expect(choice?.items).toHaveLength(11)
    expect(choice?.items[0]).toEqual({
      id: LAYER('Color00'),
      label: { en: ['Color '] },
      selected: true
    })
    expect(choice?.items[1]).toEqual({
      id: LAYER('ColorA'),
      label: { en: ['Color A'] },
      selected: false
    })
    expect(choice?.items.map((item) => item.label?.en?.[0])).toEqual([
      'Color ',
      'Color A',
      'Color B',
      'Color C',
      'Color D',
      'Shaded A',
      'Shaded B',
      'Shaded C',
      'Shaded D',
      'Sketch Hard',
      'Sketch Soft'
    ])
  })
})

describe('useCanvasHelper on a canvas without a Choice (cookbook 0009)', () => {
  it('returns the single painted image and no choice', async () => {
    const { canvasIds, helper } = await load(cookbookManifest('0009-book-1'))
    expect(canvasIds).toHaveLength(5)
    const canvasId = canvasIds[0]!
    expect(helper.getAllImages(canvasId)).toEqual([
      'https://iiif.io/api/image/3.0/example/reference/59d09e6773341f28ea166e9f3c1e674f-gallica_ark_12148_bpt6k1526005v_f18/full/max/0/default.jpg'
    ])
    expect(helper.getChoices(canvasId)).toBeNull()
  })

  it('still reports hasChoices as true', async () => {
    // todo: hasChoices compares with undefined, but getPaintables returns choice: null when there
    // is no Choice, so it is true for every canvas. Recorded as-is (item 8, characterization).
    const { canvasIds, helper } = await load(cookbookManifest('0009-book-1'))
    expect(helper.hasChoices(canvasIds[0]!)).toBe(true)
  })
})
