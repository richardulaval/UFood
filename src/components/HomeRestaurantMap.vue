<script setup>
/**
 * HomeRestaurantMap.vue
 *
 * Map view used on the home page to display all restaurants that match
 * the current filters, along with the user's location (if available).
 *
 * Key behaviors:
 * - Initializes a Mapbox map centered on the user location when available,
 *   otherwise on a default fallback (Université Laval).
 * - Draws a red marker for each restaurant in `props.restaurants`.
 * - Draws a custom blue marker for the user location.
 * - Reacts to changes in `restaurants` and `userLocation` without
 *   constantly resetting the map position (so the user can pan/zoom freely).
 *
 * Dependencies:
 * - Vue 3 `<script setup>` syntax.
 * - mapbox-gl (Mapbox GL JS v2).
 * - Font Awesome (for the user-location icon).
 * - useMapboxMap composable (shared Mapbox setup / lifecycle).
 */
import { onMounted, ref, watch, computed, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import { useMapboxMap } from '@/composables/useMapboxMap'

/**
 * Props
 * -----
 * restaurants:
 *   Array of restaurant objects returned by the API.
 *   Each restaurant must have:
 *     - location: { type: 'Point', coordinates: [lng, lat] }
 *     - name: string
 *     - address: string | null
 *   This component does not fetch data itself; it only renders the
 *   current collection passed in from the parent (Home.vue).
 *
 * userLocation:
 *   Current user position as { lng: number, lat: number }.
 *   Used to:
 *   - Center the map initially (if available).
 *   - Place a blue marker on the map.
 */
const props = defineProps({
  restaurants: {
    type: Array,
    default: () => [],
  },
  userLocation: {
    type: Object,
    default: null,
  },
})

/**
 * Mapbox composable
 * -----------------
 * - mapContainer: DOM ref for the Mapbox container element.
 * - map: Mapbox GL JS map instance (ref).
 * - isMapReady: set to true once the map's style and layers are loaded.
 * - initMap: function to create the map with initial center/zoom and an onLoad callback.
 */
const { mapContainer, map, isMapReady, initMap } = useMapboxMap()
const router = useRouter()

const handleMapNavigation = (id) => {
  router.push(`/restaurant/${id}`)
}
window.handleMapNavigation = handleMapNavigation

onUnmounted(() => {
  if (window.handleMapNavigation === handleMapNavigation) {
    delete window.handleMapNavigation
  }
})

/**
 * currentUserLocation
 * -------------------
 * Computed wrapper around props.userLocation to use with the
 * combined watcher [currentUserLocation, isMapReady].
 */
const currentUserLocation = computed(() => props.userLocation)

/**
 * userMarker
 * ----------
 * Holds the Mapbox marker instance for the user location.
 */
const userMarker = ref(null)

/**
 * restaurantMarkers
 * -----------------
 * Map<string | number, mapboxgl.Marker>
 * Registry of restaurant markers keyed by restaurant.id (or name fallback).
 * Used so we can clear/re-render when the restaurant list changes.
 */
const restaurantMarkers = ref(new Map())

/**
 * hasCenteredOnUser
 * -----------------
 * Flag used to ensure we only auto-center the map on the user once.
 * After the first automatic center, the user controls panning/zooming.
 */
const hasCenteredOnUser = ref(false)

/**
 * clearRestaurantMarkers
 * ----------------------
 * Remove all restaurant markers from the map and clear the local registry.
 */
const clearRestaurantMarkers = () => {
  restaurantMarkers.value.forEach((marker) => marker.remove())
  restaurantMarkers.value.clear()
}

/**
 * renderRestaurantMarkers
 * -----------------------
 * Render markers for the given list of restaurants.
 *
 * @param {Array<Object>} restaurants - List of restaurant objects to render.
 *
 * Behavior
 * --------
 * - Validates each restaurant's location:
 *     restaurant.location.coordinates = [lng, lat]
 * - Adds a red Mapbox marker at each valid coordinate.
 *
 * Popup
 * -----
 * - Creates a Mapbox popup per marker containing:
 *     - Restaurant name
 *     - Restaurant address
 *     - A "View details" link to `/restaurant/:id`
 * - Styles the popup via JavaScript for basic responsiveness:
 *     - Smaller max-width and padding on small screens
 *     - Vertical (column) layout:
 *         Restaurant name
 *         Address
 *         "View details" link
 * - Keeps the popup open when moving the mouse from the marker
 *   to the popup, so the user can click the link:
 *     - Opens on marker mouseenter.
 *     - Tracks hover state over marker + popup.
 *     - Closes only when the mouse leaves both marker and popup,
 *       with a small delay to avoid flicker.
 *
 * Notes
 * -----
 * - All existing restaurant markers are cleared before rendering the new list.
 * - Markers are stored in `restaurantMarkers` using `restaurant.id`
 *   (or `restaurant.name` as a fallback) as the key.
 */
const renderRestaurantMarkers = (restaurants) => {
  if (!map.value || !isMapReady.value) return
  clearRestaurantMarkers()

  restaurants.forEach((restaurant) => {
    if (
      !restaurant.location ||
      !Array.isArray(restaurant.location.coordinates) ||
      restaurant.location.coordinates.length < 2
    ) {
      return
    }

    const [lng, lat] = restaurant.location.coordinates
    if (lng == null || lat == null) return

    const marker = new mapboxgl.Marker({
      color: '#ff3860',
      anchor: 'center',
    })
      .setLngLat([lng, lat])
      .addTo(map.value)

    const popup = new mapboxgl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 20,
    })

    popup.setHTML(`
  <div class="restaurant-popup">
    <div class="restaurant-popup__content">
      <strong class="restaurant-popup__name">${restaurant.name}</strong>
      <span class="restaurant-popup__address">${restaurant.address ?? ''}</span>
      <button onclick="window.handleMapNavigation('${restaurant.id}')" class="restaurant-link">View details</button>
    </div>
  </div>
`)

    const markerEl = marker.getElement()
    let isOverMarkerOrPopup = false
    let hideTimeout = null

    /**
     * Show the popup for this marker and apply responsive styles.
     * Also re-attaches hover handlers on the popup element.
     */
    const showPopup = () => {
      isOverMarkerOrPopup = true
      if (hideTimeout) clearTimeout(hideTimeout)
      popup.setLngLat([lng, lat]).addTo(map.value)

      const popupEl = popup.getElement()
      if (popupEl) {
        Object.assign(popupEl.style, {
          maxWidth: window.innerWidth <= 600 ? '150px' : '220px', // responsive width
        })

        const contentBox = popupEl.querySelector('.mapboxgl-popup-content')
        if (contentBox) {
          Object.assign(contentBox.style, {
            padding: window.innerWidth <= 600 ? '6px 8px' : '8px 10px',
          })
        }

        const wrapper = popupEl.querySelector('.restaurant-popup__content')
        if (wrapper) {
          Object.assign(wrapper.style, {
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
          })
        }

        const nameEl = popupEl.querySelector('.restaurant-popup__name')
        if (nameEl) {
          Object.assign(nameEl.style, {
            fontSize: window.innerWidth <= 600 ? '12px' : '14px',
            fontWeight: '600',
          })
        }

        const addressEl = popupEl.querySelector('.restaurant-popup__address')
        if (addressEl) {
          Object.assign(addressEl.style, {
            fontSize: window.innerWidth <= 600 ? '11px' : '12px',
            color: '#555',
          })
        }

        const linkEl = popupEl.querySelector('.restaurant-link')
        if (linkEl) {
          Object.assign(linkEl.style, {
            fontSize: window.innerWidth <= 600 ? '11px' : '12px',
            textDecoration: 'underline',
            cursor: 'pointer',
          })
        }

        if (!popupEl._hasHoverHandlers) {
          popupEl._hasHoverHandlers = true
          popupEl.addEventListener('mouseenter', () => {
            isOverMarkerOrPopup = true
            if (hideTimeout) clearTimeout(hideTimeout)
          })
          popupEl.addEventListener('mouseleave', () => {
            isOverMarkerOrPopup = false
            hideTimeout = setTimeout(hidePopupIfNotHovered, 50)
          })
        }
      }
    }

    const hidePopupIfNotHovered = () => {
      if (!isOverMarkerOrPopup) {
        popup.remove()
      }
    }

    // Marker hover handlers
    markerEl.addEventListener('mouseenter', showPopup)

    markerEl.addEventListener('mouseleave', () => {
      isOverMarkerOrPopup = false
      hideTimeout = setTimeout(hidePopupIfNotHovered, 50)
    })

    markerEl.addEventListener('click', (event) => {
      event.stopPropagation()
      if (popup.isOpen()) {
        popup.remove()
      } else {
        showPopup()
      }
    })

    const key = restaurant.id ?? restaurant.name
    restaurantMarkers.value.set(key, marker)
  })
}

/**
 * Create or update the marker for the user location.
 *
 * - Uses a custom DOM element with a Font Awesome icon instead of
 *   the default Mapbox marker styling.
 * - If no coords are provided or the map is not ready, this is a no-op.
 */
const updateUserMarker = (coords) => {
  if (!map.value || !isMapReady.value || !isValidCoords(coords)) return

  // Remove previous user marker if it exists.
  if (userMarker.value) userMarker.value.remove()

  // Create DOM element for the marker
  const el = document.createElement('div')
  el.className = 'user-marker'
  el.innerHTML = `<i class="fa-solid fa-location-pin"></i>`

  Object.assign(el.style, {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    color: '#3b82f6',
    fontSize: '30px',
    cursor: 'pointer',
  })

  userMarker.value = new mapboxgl.Marker({
    element: el,
    anchor: 'center',
  })
    .setLngLat([coords.lng, coords.lat])
    .addTo(map.value)
}

const isValidCoords = (coords) =>
  coords && Number.isFinite(coords.lng) && Number.isFinite(coords.lat)

/**
 * Lifecycle: mounted
 *
 * - Initializes the Mapbox map using the shared useMapboxMap composable.
 * - Uses userLocation (if available) as initial center, otherwise a
 *   default fallback (Université Laval).
 * - On map load:
 *   - Draws the user marker at the initial userLocation (if any).
 *   - Renders restaurant markers.
 *
 * Note:
 * - Auto-centering on userLocation is handled by a separate watcher
 *   that listens to both userLocation and isMapReady.
 */
onMounted(() => {
  const user = props.userLocation
  const hasValidUserCenter = isValidCoords(user)

  const defaultCenter = hasValidUserCenter ? [user.lng, user.lat] : [-71.275, 46.781]

  initMap({
    center: defaultCenter,
    zoom: 14,
    onLoad: () => {
      if (hasValidUserCenter) {
        updateUserMarker(user)
      }
      renderRestaurantMarkers(props.restaurants)
    },
  })
})

/**
 * Watch: restaurants
 *
 * Whenever the list of restaurants changes (e.g. filters updated),
 * re-render all restaurant markers.
 *
 * Note: We do not recenter or zoom here on purpose so that the user
 * can keep their current map position while changing filters.
 */
watch(
  () => props.restaurants,
  (newRestaurants) => {
    if (!isMapReady.value) return
    renderRestaurantMarkers(newRestaurants)
  },
  { deep: true },
)

/**
 * Watch: [currentUserLocation, isMapReady]
 *
 * Combined watcher that reacts when:
 * - the userLocation changes, or
 * - the map becomes ready.
 *
 * Behavior
 * --------
 * - Once the map is ready AND we have a valid userLocation:
 *   - Draws/updates the user marker.
 *   - If we have not yet auto-centered on the user (hasCenteredOnUser === false),
 *     centers and zooms the map around the user and marks hasCenteredOnUser = true.
 *
 * This ensures correct behavior in both cases:
 * - userLocation is known before the map has finished loading.
 * - userLocation is received after the map is ready.
 */
watch(
  [currentUserLocation, isMapReady],
  ([coords, ready]) => {
    if (!ready || !isValidCoords(coords)) return

    updateUserMarker(coords)

    if (!hasCenteredOnUser.value) {
      map.value.setCenter([coords.lng, coords.lat])
      map.value.setZoom(14)
      hasCenteredOnUser.value = true
    }
  },
  { deep: true, immediate: true },
)
</script>

<template>
  <div ref="mapContainer" class="home-restaurant-map"></div>
</template>

<style scoped>
/**
 * Fixed-height, full-width map container with rounded corners.
 * Controls from Mapbox GL JS are positioned relative to this element.
 */
.home-restaurant-map {
  display: block;
  position: relative;
  height: 600px;
  width: 100%;
  border-radius: 8px;
  overflow: hidden;
}
</style>
