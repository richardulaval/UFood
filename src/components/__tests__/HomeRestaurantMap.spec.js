import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import HomeRestaurantMap from '../HomeRestaurantMap.vue'

const mapboxMocks = vi.hoisted(() => ({
  initMap: vi.fn(),
  push: vi.fn(),
}))

vi.mock('@/composables/useMapboxMap', () => ({
  useMapboxMap: () => {
    const map = ref({
      setCenter: vi.fn(),
      setZoom: vi.fn(),
    })
    const isMapReady = ref(false)
    const mapContainer = ref(null)

    return {
      mapContainer,
      map,
      isMapReady,
      initMap: mapboxMocks.initMap,
    }
  },
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mapboxMocks.push,
  }),
}))

vi.mock('mapbox-gl', () => ({
  default: {
    Marker: vi.fn(),
    Popup: vi.fn(),
  },
}))

describe('HomeRestaurantMap', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the map container and initializes the map with the user location', () => {
    const wrapper = mount(HomeRestaurantMap, {
      props: {
        restaurants: [],
        userLocation: { lng: -71.3, lat: 46.8 },
      },
    })

    expect(wrapper.find('.home-restaurant-map').exists()).toBe(true)
    expect(mapboxMocks.initMap).toHaveBeenCalledWith(
      expect.objectContaining({
        center: [-71.3, 46.8],
        zoom: 14,
      }),
    )
  })
})
