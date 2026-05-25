// src/composables/useMapboxMap.js
import { ref, onMounted, onBeforeUnmount } from 'vue'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'

const mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN

// Make sure token is applied once.
mapboxgl.accessToken = mapboxToken

/**
 * Shared Mapbox map setup.
 *
 * Responsibilities:
 * - Expose `mapContainer` for binding in template.
 * - Create/destroy the map instance.
 * - Expose `map` and `isMapReady`.
 * - Keep the map resized on container size changes.
 *
 * Usage:
 * const { mapContainer, map, isMapReady, initMap } = useMapboxMap()
 * onMounted(() => {
 *   initMap({ center: [lng, lat], zoom: 13 })
 * })
 */
export function useMapboxMap() {
  const mapContainer = ref(null)
  const map = ref(null)
  const isMapReady = ref(false)
  const resizeObserver = ref(null)

  /**
   * Initialize the map.
   *
   * @param {Object} options
   * @param {number[]} options.center - [lng, lat]
   * @param {number}   options.zoom
   * @param {string}   [options.style] - Mapbox style URL
   * @param {Function} [options.onLoad] - callback called once map is loaded
   */
  const initMap = (options) => {
    if (!mapContainer.value) {
      console.warn('useMapboxMap: mapContainer is not mounted yet.')
      return
    }

    const {
      center,
      zoom = 13,
      style = 'mapbox://styles/mapbox/streets-v12',
      onLoad,
    } = options || {}

    map.value = new mapboxgl.Map({
      container: mapContainer.value,
      style,
      center,
      zoom,
    })

    map.value.addControl(new mapboxgl.NavigationControl())

    map.value.on('load', () => {
      isMapReady.value = true
      map.value.resize()
      if (typeof onLoad === 'function') {
        onLoad(map.value)
      }
    })
  }

  onMounted(() => {
    // Set up ResizeObserver once container exists.
    resizeObserver.value = new ResizeObserver(() => {
      if (map.value) {
        map.value.resize()
      }
    })
    if (mapContainer.value) {
      resizeObserver.value.observe(mapContainer.value)
    }
  })

  onBeforeUnmount(() => {
    resizeObserver.value?.disconnect()
    map.value?.remove()
  })

  return {
    mapContainer,
    map,
    isMapReady,
    initMap,
  }
}
