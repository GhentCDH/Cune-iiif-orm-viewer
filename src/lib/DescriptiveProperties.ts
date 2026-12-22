import {
  getLocalizedValue,
  getLocalizedValues,
  type LocalizedValue
} from '@/lib/LocalizationHelper.ts'
import { isHttpUrl } from '@/lib/HtmlUtility.ts'

/** A label/value pair (metadata entry, requiredStatement). Values may contain IIIF HTML. */
export interface PropertyEntry {
  label: string
  values: string[]
}

/** A link to an external resource (homepage, rendering, seeAlso). Only http(s) ids are kept. */
export interface ExternalLink {
  id: string
  label: string
  format?: string
  /** seeAlso: the schema or profile the resource follows */
  profile?: string
}

/** IIIF linking properties that hold a list of external resources. */
export type LinkingProperty = 'homepage' | 'rendering' | 'seeAlso'

export interface ProviderInfo {
  id: string
  label: string
  homepage: ExternalLink[]
  /** the one logo to show (IIIF: clients pick one), or null */
  logo: string | null
}

/** The descriptive and linking properties of a manifest or canvas, localized for display. */
export interface DescriptiveProperties {
  label: string
  summary: string[]
  requiredStatement: PropertyEntry | null
  rights: string | null
  metadata: PropertyEntry[]
  provider: ProviderInfo[]
  homepage: ExternalLink[]
}

type Fields = Record<string, unknown>

// IIIF resources are untrusted JSON: read them as unknown and narrow
const fields = (value: unknown): Fields =>
  value !== null && typeof value === 'object' ? (value as Fields) : {}

const items = (value: unknown): Fields[] =>
  Array.isArray(value) ? value.filter((item) => item !== null && typeof item === 'object') : []

const languageMap = (value: unknown): LocalizedValue =>
  value !== null && typeof value === 'object' ? (value as LocalizedValue) : null

// getLocalizedValues follows IIIF Presentation 3 §4.4 but returns [''] for a missing map
const localizedValues = (value: unknown, language: string): string[] =>
  (getLocalizedValues(languageMap(value), language) ?? []).filter((item) => item !== '')

const toEntry = (entry: unknown, language: string): PropertyEntry | null => {
  const label = getLocalizedValue(languageMap(fields(entry).label), language)
  const values = localizedValues(fields(entry).value, language)
  return label && values.length > 0 ? { label, values } : null
}

const primaryLanguage = (code: string) => code.toLowerCase().split('-')[0]

/** The label for a resource without one: its id and its position among the links. */
export type FallbackLabel = (id: string, index: number) => string

const toLink = (
  resource: Fields,
  language: string,
  index = 0,
  fallbackLabel: FallbackLabel = (id) => id
): ExternalLink => {
  const id = resource.id as string
  return {
    id,
    label: getLocalizedValue(languageMap(resource.label), language) || fallbackLabel(id, index),
    ...(typeof resource.format === 'string' ? { format: resource.format } : {}),
    ...(typeof resource.profile === 'string' ? { profile: resource.profile } : {})
  }
}

const toLinks = (resources: unknown, language: string): ExternalLink[] => {
  const links = items(resources).filter((resource) => isHttpUrl(resource.id))

  // IIIF: clients should process the `language` of external resources. Prefer links in the
  // viewer language (and links without a language); if none are left, show them all.
  const inLanguage = links.filter((resource) => {
    const codes = Array.isArray(resource.language) ? resource.language : []
    return (
      codes.length === 0 ||
      codes.some(
        (code) => typeof code === 'string' && primaryLanguage(code) === primaryLanguage(language)
      )
    )
  })

  return (inLanguage.length > 0 ? inLanguage : links).map((resource) => toLink(resource, language))
}

const uniqueById = (links: ExternalLink[]): ExternalLink[] => {
  const seen = new Set<string>()
  return links.filter((link) => !seen.has(link.id) && seen.add(link.id))
}

const toProvider = (agent: Fields, language: string): ProviderInfo => {
  const logo = items(agent.logo).find((item) => isHttpUrl(item.id))
  return {
    id: typeof agent.id === 'string' ? agent.id : '',
    label: getLocalizedValue(languageMap(agent.label), language),
    homepage: toLinks(agent.homepage, language),
    logo: logo ? (logo.id as string) : null
  }
}

/**
 * Read the descriptive and linking properties of a vault object (manifest or canvas), localized
 * for `language`. Empty properties come back as '' / [] / null. External links and logos that are
 * not http(s) urls are dropped.
 */
export function getDescriptiveProperties(
  resource: unknown,
  language: string
): DescriptiveProperties {
  const { label, summary, requiredStatement, rights, metadata, provider, homepage } =
    fields(resource)
  return {
    label: getLocalizedValue(languageMap(label), language),
    summary: localizedValues(summary, language),
    requiredStatement: requiredStatement ? toEntry(requiredStatement, language) : null,
    rights: typeof rights === 'string' && rights ? rights : null,
    metadata: items(metadata)
      .map((entry) => toEntry(entry, language))
      .filter((entry): entry is PropertyEntry => entry !== null),
    provider: items(provider).map((agent) => toProvider(agent, language)),
    homepage: toLinks(homepage, language)
  }
}

/** Whether there is anything to show besides the label. */
export function hasDescriptiveProperties(properties: DescriptiveProperties): boolean {
  return (
    properties.summary.length > 0 ||
    properties.requiredStatement !== null ||
    properties.rights !== null ||
    properties.metadata.length > 0 ||
    properties.provider.length > 0 ||
    properties.homepage.length > 0
  )
}

/**
 * The link for a `rights` value: http(s) only. Creative Commons and RightsStatements.org use
 * http URIs; IIIF lets clients link users to the equivalent https URIs.
 */
export function rightsLink(rights: string | null): string | null {
  if (!isHttpUrl(rights)) return null
  return rights.replace(/^http:\/\/(creativecommons\.org|rightsstatements\.org)\//i, 'https://$1/')
}

/**
 * The links in a linking property (`rendering`, `seeAlso`, `homepage`) of each resource, e.g.
 * `[manifest, canvas]`: in that order, each id once. Missing resources are skipped. Links are
 * filtered by language as in getDescriptiveProperties.
 */
export function getLinkedResources(
  resources: unknown[],
  property: LinkingProperty,
  language: string
): ExternalLink[] {
  return uniqueById(resources.flatMap((resource) => toLinks(fields(resource)[property], language)))
}

/**
 * Links to the resources themselves (painted images, annotation pages): http(s) ids only, each
 * id once, not filtered by language. An unlabelled resource gets `fallbackLabel(id, index)`
 * (default: its id), where index is its position among the http(s) resources.
 */
export function getResourceLinks(
  resources: unknown[],
  language: string,
  fallbackLabel?: FallbackLabel
): ExternalLink[] {
  return uniqueById(
    items(resources)
      .filter((resource) => isHttpUrl(resource.id))
      .map((resource, index) => toLink(resource, language, index, fallbackLabel))
  )
}

/** The last non-empty part of a url's path (a file name), or its host; the input if not a url. */
export function lastPathSegment(url: string): string {
  try {
    const { pathname, host } = new URL(url)
    return pathname.split('/').filter(Boolean).pop() ?? host
  } catch {
    return url
  }
}

/** Whether any of the resources (manifest, canvas) has a requiredStatement or rights. */
export function hasRightsInformation(resources: unknown[], language: string): boolean {
  return resources.some((resource) => {
    const { requiredStatement, rights } = getDescriptiveProperties(resource, language)
    return requiredStatement !== null || rights !== null
  })
}
