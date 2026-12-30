import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import type { Annotation } from '@iiif/parser/presentation-3/types'
import ImageViewer from '@/components/ImageViewer/ImageViewer.vue'

type Handler = (anno: { id: string }) => void

// OSD and Annotorious fakes: image coordinates map 1:1 to the viewer element
const createFakes = () => {
  const handlers: Record<string, Handler> = {}
  const osd = {
    world: {
      getItemAt: () => ({ imageToViewerElementCoordinates: (p: { x: number; y: number }) => p })
    },
    viewport: { getContainerSize: () => ({ x: 600, y: 400 }) },
    addHandler: vi.fn(),
    removeHandler: vi.fn()
  }
  const annotorious = {
    on: (event: string, handler: Handler) => {
      handlers[event] = handler
    },
    setStyle: () => {},
    state: {
      store: {
        getAnnotation: () => ({
          target: {
            selector: { geometry: { bounds: { minX: 100, minY: 200, maxX: 200, maxY: 260 } } }
          }
        })
      }
    }
  }
  return { osd, annotorious, handlers }
}

const mountViewer = async () => {
  const fakes = createFakes()
  const wrapper = mount(ImageViewer, {
    props: { annotations: [{ id: 'a1', type: 'Annotation' } as unknown as Annotation], tileSources: [] },
    slots: {
      'annotation-popup': `<template #annotation-popup="scope">
        <span class="popup-content">{{ scope.annotationId }} {{ scope.placement }}</span>
      </template>`
    },
    global: { stubs: { VueOpenSeadragon: true } }
  })
  wrapper
    .findComponent({ name: 'VueOpenSeadragon' })
    .vm.$emit('ready', fakes.osd, fakes.annotorious)
  await nextTick()
  return { wrapper, ...fakes }
}

describe('ImageViewer annotation popup', () => {
  it('shows the annotation-popup slot when a shape is entered and hides it on leave', async () => {
    const { wrapper, handlers } = await mountViewer()
    handlers.mouseEnterAnnotation!({ id: 'a1' })
    await nextTick()
    expect(wrapper.find('.popup-content').text()).toBe('a1 top')

    handlers.mouseLeaveAnnotation!({ id: 'a1' })
    await nextTick()
    expect(wrapper.find('.popup-content').exists()).toBe(false)
  })

  it('does not show a popup for a hovered id from outside the image', async () => {
    const { wrapper } = await mountViewer()
    await wrapper.setProps({ hoveredAnnotationIds: ['a1'] })
    expect(wrapper.find('.popup-content').exists()).toBe(false)
  })

  it('shows no popup for an id that is not among the annotations', async () => {
    const { wrapper, handlers } = await mountViewer()
    handlers.mouseEnterAnnotation!({ id: 'unknown' })
    await nextTick()
    expect(wrapper.find('.popup-content').exists()).toBe(false)
  })

  it('updates on viewport changes while shown and removes its handler', async () => {
    const { wrapper, handlers, osd } = await mountViewer()
    handlers.mouseEnterAnnotation!({ id: 'a1' })
    expect(osd.addHandler).toHaveBeenCalledWith('update-viewport', expect.any(Function))
    const handler = osd.addHandler.mock.calls[0]![1]

    handlers.mouseLeaveAnnotation!({ id: 'a1' })
    expect(osd.removeHandler).toHaveBeenCalledWith('update-viewport', handler)

    handlers.mouseEnterAnnotation!({ id: 'a1' })
    wrapper.unmount()
    expect(osd.removeHandler).toHaveBeenCalledTimes(2)
  })

  it('keeps the popup from catching the pointer', async () => {
    const { wrapper, handlers } = await mountViewer()
    handlers.mouseEnterAnnotation!({ id: 'a1' })
    await nextTick()
    expect(wrapper.find('.popup-content').element.parentElement!.classList).toContain(
      'image-viewer__popup'
    )
  })
})
