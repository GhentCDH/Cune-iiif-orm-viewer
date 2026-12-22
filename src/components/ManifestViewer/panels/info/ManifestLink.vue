<template>
  <PropertyList v-if="isHttpUrl(url)">
    <PropertyItem label="IIIF manifest">
      <div class="flex items-start gap-1">
        <a :href="url" target="_blank" class="break-all">{{ url }}</a>
        <Button
          v-if="isSupported"
          :icon="copied ? 'pi pi-check' : 'pi pi-copy'"
          text
          rounded
          size="small"
          title="Copy manifest URL"
          aria-label="Copy manifest URL"
          @click="copy(url)"
        />
      </div>
    </PropertyItem>
  </PropertyList>
</template>

<script setup lang="ts">
import { toRefs } from 'vue'
import Button from 'primevue/button'
import { useClipboard } from '@vueuse/core'
import { isHttpUrl } from '@/lib/HtmlUtility.ts'
import PropertyList from '@/components/ManifestViewer/ui/PropertyList.vue'
import PropertyItem from '@/components/ManifestViewer/ui/PropertyItem.vue'

interface Props {
  /** the manifest url that was loaded */
  url: string
}

const props = defineProps<Props>()
const { url } = toRefs(props)

const { copy, copied, isSupported } = useClipboard({ source: url })
</script>
