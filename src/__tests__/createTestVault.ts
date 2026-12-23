import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Vault } from '@iiif/helpers/vault'

const O3859 = 'https://iiif.ghentcdh.ugent.be/iiif/manifests/cune-iiif-orm:sde:O.3859'
const COOKBOOK = 'https://iiif.io/api/cookbook/recipe'
// Hand-made, shaped after cookbook 0261: no cookbook recipe has manifest-level annotations.
const SYNTHETIC = 'https://example.org/iiif/manifest-annotations'
// Hand-made: a transliteration on its first canvas only, for availability that changes per canvas.
const PER_CANVAS = 'https://example.org/iiif/per-canvas-content'

/**
 * Known URLs and the fixture file (relative to `./fixtures/`) that answers them.
 * Fixtures are snapshots of the live documents, so tests run offline and stay stable.
 */
export const FIXTURES: Record<string, string> = {
  [`${O3859}/manifest.json`]: 'cuneiiiform/O.3859.manifest.json',
  [`${O3859}/annotation-page/O.3859-layer-presets.json`]:
    'cuneiiiform/O.3859-layer-presets.annotation-page.json',
  [`${O3859}/annotation-page/O.3859-translations.json`]:
    'cuneiiiform/O.3859-translations.annotation-page.json',
  [`${O3859}/annotation-page/O.3859-transliterations.json`]:
    'cuneiiiform/O.3859-transliterations.annotation-page.json',
  [`${O3859}/annotation-page/O.3859-signs.json`]: 'cuneiiiform/O.3859-signs.annotation-page.json',
  [`${COOKBOOK}/0269-embedded-or-referenced-annotations/annotationpage.json`]:
    'cookbook/0269-embedded-or-referenced-annotations.annotationpage.json',
  [`${COOKBOOK}/0011-book-3-behavior/manifest-individuals.json`]:
    'cookbook/0011-book-3-behavior.manifest-individuals.json',
  [`${SYNTHETIC}/manifest.json`]: 'synthetic/manifest-annotations.manifest.json',
  [`${SYNTHETIC}/page/c2.json`]: 'synthetic/manifest-annotations.page-c2.json',
  [`${PER_CANVAS}/manifest.json`]: 'synthetic/per-canvas-content.manifest.json',
  ...Object.fromEntries(
    [
      '0006-text-language',
      '0008-rights',
      '0009-book-1',
      '0019-html-in-annotations',
      '0021-tagging',
      '0029-metadata-anywhere',
      '0046-rendering',
      '0047-homepage',
      '0053-seeAlso',
      '0234-provider',
      '0261-non-rectangular-commenting',
      '0269-embedded-or-referenced-annotations'
    ].map((recipe) => [`${COOKBOOK}/${recipe}/manifest.json`, `cookbook/${recipe}.manifest.json`])
  )
}

export const O3859_MANIFEST = `${O3859}/manifest.json`
export const O3859_CANVAS = `${O3859}/canvas/0001`
export const SYNTHETIC_MANIFEST = `${SYNTHETIC}/manifest.json`
export const PER_CANVAS_MANIFEST = `${PER_CANVAS}/manifest.json`
export const syntheticId = (path: string) => `${SYNTHETIC}/${path}`
export const cookbookManifest = (recipe: string) => `${COOKBOOK}/${recipe}/manifest.json`

// A path, not `new URL()`: in the jsdom environment the global URL is jsdom's, which node:fs rejects.
const FIXTURE_DIR = join(dirname(fileURLToPath(import.meta.url)), 'fixtures')

export const readFixture = (file: string): unknown =>
  JSON.parse(readFileSync(join(FIXTURE_DIR, file), 'utf-8'))

/**
 * A fresh Vault (not the app singleton) whose fetches are served from fixtures.
 * An unknown URL rejects, so a test never reaches the network.
 * `fetched` lists every URL the vault asked for, in order.
 */
export const createTestVault = (fixtures: Record<string, string> = FIXTURES) => {
  const fetched: string[] = []
  const vault = new Vault({
    customFetcher: async (url: string) => {
      fetched.push(url)
      const file = fixtures[url]
      if (!file) {
        throw new Error(`createTestVault: no fixture for ${url}`)
      }
      return readFixture(file)
    }
  })
  return { vault, fetched }
}
