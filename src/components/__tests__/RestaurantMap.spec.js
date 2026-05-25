import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ref } from 'vue'
import RestaurantMap from '../RestaurantMap.vue'

const mapboxMocks = vi.hoisted(() => ({
  initMap: vi.fn(),
}))

vi.mock('@/composables/useMapboxMap', () => ({
  useMapboxMap: () => {
    const mapContainer = ref(null)
    const map = ref(null)
    const isMapReady = ref(false)

    return {
      mapContainer,
      map,
      isMapReady,
      initMap: mapboxMocks.initMap,
    }
  },
}))

vi.mock('mapbox-gl', () => ({
  default: {
    Marker: vi.fn(),
    Popup: vi.fn(),
  },
}))

vi.mock('@mapbox/mapbox-gl-directions/dist/mapbox-gl-directions', () => ({
  default: vi.fn(),
}))

describe('RestaurantMap', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    global.fetch = vi.fn(() =>
      Promise.resolve({
        json: () =>
          Promise.resolve({
            features: [{ center: [-71.27, 46.78] }],
          }),
      }),
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders the map container, hides directions panel when requested, and initializes from the geocoded address', async () => {
    const wrapper = mount(RestaurantMap, {
      props: {
        address: '2325 Rue de l Universite, Quebec, QC',
        showInstructions: false,
      },
    })

    await flushPromises()

    const mapElement = wrapper.find('.restaurant-map')

    expect(mapElement.exists()).toBe(true)
    expect(mapElement.classes()).toContain('hide-directions-panel')
    expect(mapboxMocks.initMap).toHaveBeenCalledWith(
      expect.objectContaining({
        center: [-71.27, 46.78],
        zoom: 13,
      }),
    )
  })
})
