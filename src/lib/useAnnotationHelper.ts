import {expandTarget} from "@iiif/helpers";
import type { Vault } from '@iiif/helpers/vault'
import type {AnnotationPage, Annotation} from "@iiif/parser/presentation-3/types";
import { ensureArray } from '@/lib/ArrayHelper.ts'

export type AnnotationLoadResult = {
    annotations: Annotation[]
    // ids of the referenced (external) pages that loaded, in manifest order
    externalPageIds: string[]
}

type PageRef = { id: string, type: 'AnnotationPage' }
// the parts of a vault-normalized annotation page (or its container) that the loader reads
type NormalizedPage = { id: string, items: unknown[], 'iiif-parser:isExternal'?: boolean }
type NormalizedContainer = { annotations?: PageRef[] }
type LoadedPage = { id: string, external: boolean }

const emptyResult = (): AnnotationLoadResult => ({ annotations: [], externalPageIds: [] })

// @ts-ignore
export const useAnnotationHelper = (vault: Vault) => {

    // Follows helpers' canvasLoadExternalAnnotationPages, but tolerates failing pages:
    // embedded pages are used as they are (their id need not be fetchable), referenced pages are
    // fetched once, and a failing page is skipped with a warning instead of losing all of them.
    const loadPage = async (pageRef: PageRef): Promise<LoadedPage> => {
        const page = vault.get(pageRef) as unknown as NormalizedPage
        // `iiif-parser:isExternal` is a parser marker, not a documented API; helpers relies on it too
        if (page.items.length > 0 && !page['iiif-parser:isExternal']) {
            return { id: page.id, external: false }
        }
        // Fetch at most once. vault.ensureLoaded doesn't wait for a request that is still running
        // (another viewer, or a quick canvas switch), so join that one with vault.load instead.
        // A page that failed before is not fetched again: its request status tells us.
        let status = vault.requestStatus(page.id)
        if (!status || status.loadingState === 'RESOURCE_LOADING') {
            await vault.load(page.id)
            status = vault.requestStatus(page.id)
        }
        if (status?.loadingState === 'RESOURCE_ERROR') {
            throw new Error(status.error ?? 'Annotation page could not be loaded')
        }
        // the page may have been served under another id (redirect)
        return { id: status?.resourceUri ?? page.id, external: true }
    }

    const loadAnnotationPages = async (pageRefs: PageRef[]): Promise<AnnotationLoadResult> => {
        const result = emptyResult()
        const pages = await Promise.allSettled(pageRefs.map(loadPage))
        pages.forEach((page, index) => {
            const pageId = pageRefs[index]!.id
            if (page.status === 'rejected') {
                console.warn('Failed to load annotation page', pageId, page.reason)
                return
            }
            const annotationPage = vault.getObject<AnnotationPage>(page.value.id)
            if (annotationPage && Array.isArray(annotationPage.items)) {
                result.annotations.push(...(annotationPage.items as Annotation[]))
            }
            if (page.value.external) {
                result.externalPageIds.push(pageId)
            }
        })
        return result
    }

    // annotation pages of a canvas, keeping only the annotations that target that canvas
    const getCanvasAnnotations = async (canvasId: string): Promise<AnnotationLoadResult> => {
        const canvas = vault.get({ id: canvasId, type: 'Canvas' }) as unknown as NormalizedContainer | null
        if (!canvas) return emptyResult()

        const { annotations, externalPageIds } = await loadAnnotationPages(canvas.annotations ?? [])
        const matching = annotations.filter((annotation) => {
            if (getMatchingTargets(canvasId, ensureArray(annotation.target)).length === 0) {
                console.warn(
                  `Annotation ${annotation.id} does not target canvas ${canvasId}, skipping.`
                )
                return false
            }
            return true
        })
        return { annotations: matching, externalPageIds }
    }

    // annotation pages of the manifest, unfiltered: their annotations may target any canvas
    const getManifestAnnotations = async (manifestId: string): Promise<AnnotationLoadResult> => {
        const manifest = vault.get({ id: manifestId, type: 'Manifest' }) as unknown as NormalizedContainer | null
        if (!manifest) return emptyResult()
        return loadAnnotationPages(manifest.annotations ?? [])
    }

    const filterAnnotationsByTarget = (annotations: Annotation[], sourceId: string): Annotation[] => {
        return annotations.filter(
            (annotation) => getMatchingTargets(sourceId, ensureArray(annotation.target)).length > 0
        )
    }

    const isTargetMatchingSource = (sourceId: string, target: string | string[] ) => {
        const targets = ensureArray(target)
        for (const t of targets) {
            const expandedTarget = expandTarget(t)
            if (typeof expandedTarget.source === 'string' && expandedTarget.source === sourceId) {
                return true
            }
            if (typeof expandedTarget.source === 'object' && 'id' in expandedTarget.source && expandedTarget.source.id === sourceId) {
                return true
            }
        }
    }

    const getMatchingTargets = (sourceId: string, targets: Array<any>): Array<any> => {
        const matchingTargets = []
        for (const target of targets) {
            if (isTargetMatchingSource(sourceId, target)) {
                matchingTargets.push(target)
            }
        }
        return matchingTargets
    }

    return {
        getCanvasAnnotations,
        getManifestAnnotations,
        filterAnnotationsByTarget,
        isTargetMatchingSource,
        getMatchingTargets,
    }

}

