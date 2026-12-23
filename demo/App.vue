<script setup lang="ts">
import { ref, onMounted } from 'vue'
import InputText from 'primevue/inputtext'
import Button from 'primevue/button'

// import child components
import { ManifestViewer } from '../src/index'
import Menubar from 'primevue/menubar'

const verbose = ref(false)
const manifestId = ref<string | null>(null)
const inputManifestId = ref('')

const menuBarItems = ref([])

// Example manifests, from ./config.json (in dev, the Vite server answers it with config.dev.json)
interface ExampleManifest {
  url: string
  label?: string
}

interface ExampleGroup {
  label: string
  manifests: ExampleManifest[]
}

const exampleGroups = ref<ExampleGroup[]>([])

const isExampleGroup = (group: unknown): group is ExampleGroup => {
  const g = group as ExampleGroup
  return (
    typeof g?.label === 'string' &&
    Array.isArray(g.manifests) &&
    g.manifests.every((m) => typeof m?.url === 'string')
  )
}

// a missing or invalid config only costs the examples: the URL field keeps working
const loadExampleGroups = async (): Promise<ExampleGroup[]> => {
  try {
    const response = await fetch('./config.json')
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const groups = (await response.json())?.groups
    if (!Array.isArray(groups) || !groups.every(isExampleGroup)) {
      throw new Error('expected { "groups": [{ "label", "manifests": [{ "url" }] }] }')
    }
    return groups
  } catch (error) {
    console.warn('Could not load the example manifests from config.json:', error)
    return []
  }
}

onMounted(async () => {
  exampleGroups.value = await loadExampleGroups()
})

// Read manifestId from URL parameter on mount
onMounted(() => {
  const urlParams = new URLSearchParams(window.location.search)
  const urlManifestId = urlParams.get('iiif-content')

  if (urlManifestId) {
    manifestId.value = urlManifestId
  }
})

// Handle form submission
const loadManifest = () => {
  if (inputManifestId.value.trim()) {
    manifestId.value = inputManifestId.value.trim()

    // Update URL without page reload
    const url = new URL(window.location.href)
    url.searchParams.set('iiif-content', manifestId.value)
    window.history.pushState({}, '', url)
  }
}

// Load a specific manifest URL
const loadManifestUrl = (url: string) => {
  manifestId.value = url

  // Update URL without page reload
  const newUrl = new URL(window.location.href)
  newUrl.searchParams.set('iiif-content', url)
  window.history.pushState({}, '', newUrl)
}

// an example URL is a real link to the viewer, so it can be opened in a new tab or copied
const viewerLink = (url: string): string => {
  const link = new URL(window.location.href)
  link.searchParams.set('iiif-content', url)
  return link.search
}

// a plain click loads the example here, like its button; modified clicks keep the browser's behaviour
const openExample = (event: MouseEvent, url: string) => {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  loadManifestUrl(url)
}

// Handle reset/change manifest
const resetManifest = () => {
  manifestId.value = null
  inputManifestId.value = ''

  // Remove URL parameter
  const url = new URL(window.location.href)
  url.searchParams.delete('iiif-content')
  window.history.pushState({}, '', url)
}
</script>

<template>
  <section class="w-full h-full flex flex-col">
    <!-- Show form when no manifestId is loaded -->
    <div v-if="!manifestId" class="flex-1 flex items-center justify-center bg-gray-50">
      <div class="w-full max-w-2xl p-8 bg-white rounded-lg shadow-lg">
        <h1 class="text-2xl font-bold mb-2 text-gray-800">Cune-iiif-orm IIIF Manifest Viewer</h1>
        <p class="text-gray-600 mb-6">
          Enter a Cune-iiif-orm IIIF Manifest URL to view the content
        </p>

        <form @submit.prevent="loadManifest" class="flex flex-col gap-4">
          <div class="flex flex-col gap-2">
            <label for="manifestUrl" class="text-sm font-medium text-gray-700">
              IIIF Manifest URL
            </label>
            <InputText
              id="manifestUrl"
              v-model="inputManifestId"
              type="url"
              placeholder="https://example.com/iiif/manifest.json"
              required
              class="w-full"
            />
          </div>

          <Button
            type="submit"
            label="Load Manifest"
            icon="pi pi-eye"
            :disabled="!inputManifestId.trim()"
          />
        </form>

        <div
          v-for="group in exampleGroups"
          :key="group.label"
          class="mt-6 p-4 rounded border border-blue-200"
        >
          <p class="text-sm text-blue-800 font-medium mb-3">{{ group.label }}:</p>
          <ul class="space-y-2">
            <li v-for="example in group.manifests" :key="example.url" class="flex items-start gap-2">
              <Button
                icon="pi pi-eye"
                size="small"
                @click="loadManifestUrl(example.url)"
                class="flex-shrink-0"
                aria-label="Load this manifest"
              />
              <span v-if="example.label" class="text-sm text-blue-700 self-center">
                {{ example.label }}
                <a
                  :href="viewerLink(example.url)"
                  class="block break-all text-xs hover:underline"
                  @click="openExample($event, example.url)"
                  >{{ example.url }}</a
                >
              </span>
              <a
                v-else
                :href="viewerLink(example.url)"
                class="text-sm text-blue-700 break-all self-center hover:underline"
                @click="openExample($event, example.url)"
                >{{ example.url }}</a
              >
            </li>
          </ul>
        </div>
      </div>
    </div>

    <!-- Show viewer when manifestId is loaded -->
    <template v-else>
      <Menubar :model="menuBarItems" class="">
        <template #start>
          <h3>Cune-iiif-orm IIIF Viewer</h3>
        </template>
        <template #item="{ item, props }">
          <a class="flex items-center" v-bind="props.action">
            <span :class="item.icon" />
            <span class="ml-2">{{ item.label }}</span>
          </a>
        </template>
        <template #end>
          <Button
            icon="pi pi-times"
            label="Change Manifest"
            severity="secondary"
            size="small"
            class="right-2"
            @click="resetManifest"
          />
        </template>
      </Menubar>
      <ManifestViewer
        :verbose="verbose"
        :manifest-id="manifestId"
        :viewer-state-id="undefined"
        class="flex-1"
        v-if="manifestId"
      >
      </ManifestViewer>
    </template>
  </section>
</template>
