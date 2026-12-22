# Cune-iiif-orm IIIF Viewer

This repository contains a Vue 3 based IIIF viewer for the Cune-iiif-orm project.


![img.png](img.png)

## Installation

```bash
pnpm add @ghentcdh/cune-iiif-orm-viewer
```

Import the required CSS in your entry file:

```js
import '@ghentcdh/cune-iiif-orm-viewer/style.css'
```

### Peer dependencies

| Package | Version |
|---------|---------|
| `vue` | `^3.5.13` |
| `@iiif/helpers` | `^4.0.6` |
| `@iiif/parser` | `^4.0.7` |
| `@vueuse/core` | `^15.1.0` |

`@iiif/helpers` 4, `@iiif/parser` 4 and `@vueuse/core` 15 require Node 22 or newer to install and build.

---

## Usage

```vue
<script setup>
import { ManifestViewer } from '@ghentcdh/cune-iiif-orm-viewer'
</script>

<template>
  <ManifestViewer :manifest-id="manifestUrl" />
</template>
```

---

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `manifest-id` | `string` | required | IIIF manifest URL to load |
| `verbose` | `boolean` | `false` | Enable debug logging |
| `viewer-state-id` | `string` | `undefined` | Optional ID to scope/persist viewer state across instances |

---

## Slots

Slots receive their scope via Vue's provide/inject mechanism. Each slot is passed a scope object that exposes controls for the active image viewer. Use named slots with the `#slot-name="scope"` syntax to access these controls.

### Available slots

| Slot name | Scope | Position |
|-----------|-------|----------|
| `image-controls-bottom` | `ImageControlsScope` | Appended after zoom/rotation buttons (bottom-left overlay) |
| `image-controls-top` | `ImageControlsScope` | Appended after annotation toggle (top-left overlay) |
| `image-controls-bottom-right` | `ImageControlsScope` | Appended after the previous/next canvas buttons (bottom-right overlay; the buttons only show when the manifest has more than one canvas) |
| `image-controls-top-right` | `ImageControlsScope` | Placed before the fullscreen button (top-right overlay; the button only shows when the browser supports the Fullscreen API) |

The image viewer is rebuilt when the canvas changes, and the content of these slots with it: keep any state your slot content needs in the host, not in the slot's components.

### `ImageControlsScope`

| Property | Type | Description |
|----------|------|-------------|
| `zoomIn` | `() => void` | Zoom in |
| `zoomOut` | `() => void` | Zoom out |
| `goHome` | `() => void` | Reset to home view |
| `rotateLeft` | `() => void` | Rotate counter-clockwise |
| `rotateRight` | `() => void` | Rotate clockwise |
| `osd` | `any` | Raw OpenSeadragon viewer instance |
| `previousCanvas` | `() => void` | Go to the previous canvas (does nothing on the first) |
| `nextCanvas` | `() => void` | Go to the next canvas (does nothing on the last) |
| `canvasIndex` | `number` | Zero-based index of the current canvas in the manifest's sequence (-1 if the current canvas is not in it) |
| `canvasCount` | `number` | Number of canvases in the sequence |
| `toggleFullscreen` | `() => Promise<void>` | Switch the image panel to fullscreen and back |
| `isFullscreen` | `boolean` | Whether the image panel is fullscreen |

### Example

```vue
<ManifestViewer :manifest-id="manifestUrl">
  <template #image-controls-bottom="{ goHome, osd }">
    <button @click="download(osd)">Download</button>
  </template>
  <template #image-controls-top>
    <MyCustomToggle />
  </template>
</ManifestViewer>
```

---

## TypeScript types

The following types are exported from the package:

```ts
import type {
  ManifestViewerProps,
  ManifestViewerSlots,
  ImageControlsScope,
} from '@ghentcdh/cune-iiif-orm-viewer'
```

## Credits

Development by [Ghent Centre for Digital Humanities - Ghent University](https://www.ghentcdh.ugent.be/). Funded by the [GhentCDH research projects](https://www.ghentcdh.ugent.be/projects).

<img src="https://www.ghentcdh.ugent.be/ghentcdh_logo_blue_text_transparent_bg_landscape.svg" alt="Landscape" width="500">
