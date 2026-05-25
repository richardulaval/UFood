<script setup>
/**
 * RestaurantMap.vue
 *
 * Map view for the restaurant details page.
 *
 * Key behaviors:
 * - Geocodes the restaurant's human-readable address to coordinates.
 * - Initializes a Mapbox map centered on the restaurant.
 * - Draws:
 *   - A red marker at the restaurant location, with a popup showing the address.
 *   - A blue marker at the user's current location (if available).
 * - Integrates Mapbox Directions to:
 *   - Compute and display a route from userLocation to the restaurant.
 *   - Optionally show/hide the written directions panel.
 *
 * Dependencies:
 * - Vue 3 `<script setup>` syntax.
 * - mapbox-gl (Mapbox GL JS v2).
 * - @mapbox/mapbox-gl-directions.
 * - useMapboxMap composable (shared Mapbox setup / lifecycle).
 */
import { onMounted, ref, watch } from 'vue'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import MapboxDirections from '@mapbox/mapbox-gl-directions/dist/mapbox-gl-directions'
import '@mapbox/mapbox-gl-directions/dist/mapbox-gl-directions.css'
import { useMapboxMap } from '@/composables/useMapboxMap'
/**
 * Mapbox public access token.
 * Used directly for geocoding requests and Directions control.
 */
const mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN
/**
 * Props
 * -----
 * address:
 *   Human-readable address of the restaurant (destination).
 *   Used for geocoding to obtain coordinates and to show in the popup.
 *
 * userLocation:
 *   Current user position as an object: { lng: number, lat: number }.
 *   Used as the route origin when directions are requested.
 *
 * directionsTrigger:
 *   A numeric counter from the parent. Every time this number changes,
 *   the component recomputes the route between userLocation and the
 *   geocoded restaurant coordinates.
 *
 * showInstructions:
 *   Controls visibility of the Mapbox written directions panel.
 *   - true  => instructions panel visible.
 *   - false => instructions panel hidden (via CSS); the route remains.
 */
const props = defineProps({
  address: {
    type: String,
    default: '',
  },
  userLocation: {
    type: Object,
    default: null,
  },
  directionsTrigger: {
    type: Number,
    default: 0,
  },
  showInstructions: {
    type: Boolean,
    default: true,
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

/**
 * Coordinates of the restaurant, obtained via Mapbox Geocoding API.
 * Shape: { lng: number, lat: number } | null
 */
const restaurantCoords = ref(null)
/**
 * Restaurant marker instance.
 */
const restaurantMarker = ref(null)
/**
 * User location marker instance.
 */
const userMarker = ref(null)
/**
 * Mapbox Directions control instance.
 * Responsible for:
 * - computing routes between origin and destination
 * - rendering the route line and instructions
 * - providing a UI panel
 */
const directionsControl = ref(null)
/**
 * Geocode an address to coordinates using the Mapbox Geocoding API.
 *
 * @param {string} address - Human-readable address to geocode.
 * @returns {Promise<{ lng: number, lat: number } | null>}
 */
const geocodeAddress = async (address) => {
  if (!address) return null
  const encoded = encodeURIComponent(address)
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encoded}.json?access_token=${mapboxToken}`
  const res = await fetch(url)
  const data = await res.json()
  const coords = data?.features?.[0]?.center
  if (!coords) return null
  return { lng: coords[0], lat: coords[1] }
}

/**
 * setupDirectionsControl
 * ----------------------
 * Create the Mapbox Directions control and add it to the map.
 *
 * Behavior
 * --------
 * - Uses driving profile with metric units.
 * - Hides the input fields and profile switcher UI.
 * - Keeps instructions enabled (visibility of the instructions panel
 *   is controlled externally via CSS and the `showInstructions` prop).
 * - When a route is computed, hides default waypoints/endpoints and
 *   adjusts the route line width.
 */
const setupDirectionsControl = () => {
  directionsControl.value = new MapboxDirections({
    accessToken: import.meta.env.VITE_MAPBOX_TOKEN,
    unit: 'metric',
    profile: 'mapbox/driving',
    controls: {
      inputs: false,
      instructions: true,
      profileSwitcher: false,
    },
    interactive: false,
  })

  directionsControl.value.on('route', () => {
    hideDirectionsEndpoints()
    adjustRouteLineWidth(2)
  })

  map.value.addControl(directionsControl.value, 'top-left')
}

/**
 * initializeMap
 * -------------
 * Initialize (or reinitialize) the map based on the given address.
 *
 * Steps:
 * - Geocode the provided address to get `restaurantCoords`.
 * - If no map exists yet, create it via `initMap`:
 *   - center on the restaurant,
 *   - set an initial zoom of 13,
 *   - on load, draw the restaurant + user markers and set up Directions.
 * - If the map already exists:
 *   - update the restaurant marker,
 *   - recenter the map on the new restaurant coordinates.
 *
 * @param {string} address - Restaurant address string.
 */
const initializeMap = async (address) => {
  restaurantCoords.value = await geocodeAddress(address)
  if (!restaurantCoords.value) return

  if (!map.value) {
    // First-time map creation via composable
    initMap({
      center: [restaurantCoords.value.lng, restaurantCoords.value.lat],
      zoom: 13,
      onLoad: () => {
        updateRestaurantMarker(restaurantCoords.value)
        setupDirectionsControl()
      },
    })
    return
  }

  // Map already exists: just update marker/center
  updateRestaurantMarker(restaurantCoords.value)
  map.value.setCenter([restaurantCoords.value.lng, restaurantCoords.value.lat])
}

/**
 * updateRestaurantMarker
 * ----------------------
 * Create or update the marker for the restaurant location.
 *
 * @param {{ lng: number, lat: number } | null} coords - Restaurant coordinates.
 *
 * Behavior
 * --------
 * - Places a red marker at the given coordinates.
 * - Adds hover + click/tap behavior to show a popup with the restaurant address.
 * - Styles the popup responsively in JS (smaller width/text on mobile).
 */
const updateRestaurantMarker = (coords) => {
  if (!coords || !map.value) return
  // Remove previous marker if it exists.
  if (restaurantMarker.value) restaurantMarker.value.remove()
  // Create a new marker.
  restaurantMarker.value = new mapboxgl.Marker({
    color: '#ff3860',
    anchor: 'center',
  })
    .setLngLat([coords.lng, coords.lat])
    .addTo(map.value)
  // Popup with restaurant address.
  const popup = new mapboxgl.Popup({
    closeButton: false,
    closeOnClick: false,
    offset: 20,
  })

  const addressText = props.address || 'Address unknown'
  popup.setHTML(`
    <div class="restaurant-popup">
      <div class="restaurant-popup__content">
        <span class="restaurant-popup__address">${addressText}</span>
      </div>
    </div>
  `)

  const el = restaurantMarker.value.getElement()
  let popupOpen = false

  const applyResponsivePopupStyles = () => {
    const popupEl = popup.getElement()
    if (!popupEl) return

    const isMobile = window.innerWidth <= 600

    // Outer popup container
    Object.assign(popupEl.style, {
      maxWidth: isMobile ? '150px' : '220px',
    })

    // Mapbox's inner content box
    const contentBox = popupEl.querySelector('.mapboxgl-popup-content')
    if (contentBox) {
      Object.assign(contentBox.style, {
        padding: isMobile ? '6px 8px' : '8px 10px',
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

    const addressEl = popupEl.querySelector('.restaurant-popup__address')
    if (addressEl) {
      Object.assign(addressEl.style, {
        fontSize: isMobile ? '11px' : '13px',
        color: '#555',
      })
    }
  }

  const showPopup = () => {
    popup.setLngLat([coords.lng, coords.lat]).addTo(map.value)
    popupOpen = true
    applyResponsivePopupStyles()
  }

  const hidePopup = () => {
    popup.remove()
    popupOpen = false
  }

  // Desktop hover behavior
  el.addEventListener('mouseenter', () => {
    showPopup()
  })

  el.addEventListener('mouseleave', () => {
    hidePopup()
  })

  el.addEventListener('click', (event) => {
    event.stopPropagation()
    if (!popupOpen) {
      showPopup()
    } else {
      hidePopup()
    }
  })
}
/**
 * updateUserMarker
 * ----------------
 * Create or update the marker for the user location.
 *
 * @param {{ lng: number, lat: number } | null} coords - User coordinates.
 *
 * Behavior
 * --------
 * - Places a blue marker at the given coordinates.
 * - If no coords are provided, the map is not ready, or there is no map instance,
 *   this is a no-op.
 * - Removes any existing userMarker before adding the new one.
 */
const updateUserMarker = (coords) => {
  if (!coords || !map.value || !isMapReady.value) return
  if (userMarker.value) userMarker.value.remove()
  userMarker.value = new mapboxgl.Marker({
    color: '#3b82f6',
    anchor: 'center',
  })
    .setLngLat([coords.lng, coords.lat])
    .addTo(map.value)
}
/**
 * Compute and display the route from userLocation to restaurantCoords
 * using the Mapbox Directions control.
 */
const drawRoute = () => {
  if (!map.value || !isMapReady.value) return
  if (!restaurantCoords.value || !props.userLocation) return
  if (!directionsControl.value) return

  updateUserMarker(props.userLocation)

  directionsControl.value.setOrigin([props.userLocation.lng, props.userLocation.lat])
  directionsControl.value.setDestination([restaurantCoords.value.lng, restaurantCoords.value.lat])
}

/**
 * - Initializes the map based on the initial address.
 * - Sets up a resizeObserver to call map.resize() when the container changes size.
 */
onMounted(() => {
  initializeMap(props.address)
})

/**
 * Watch: restaurant address changes.
 *
 * When the parent provides a new address, re-geocode it and update the map
 * center and restaurant marker accordingly.
 */
watch(
  () => props.address,
  (newAddress) => {
    initializeMap(newAddress)
  },
)
/**
 * Watch: userLocation changes.
 *
 * - Move the user marker to the new coordinates.
 * - If a route already exists (directionsControl + restaurantCoords available),
 *   update the route origin/destination so the path follows the user.
 */
watch(
  () => props.userLocation,
  (newUserLocation) => {
    if (!newUserLocation) return
    updateUserMarker(newUserLocation)
    if (restaurantCoords.value && directionsControl.value) {
      drawRoute()
    }
  },
  { deep: true },
)
/**
 * Watch: directionsTrigger changes.
 *
 * This is driven by the parent when the user clicks the "Directions" button.
 * Each change tells this component to (re)draw the route between
 * the current userLocation and restaurantCoords.
 */
watch(
  () => props.directionsTrigger,
  () => {
    drawRoute()
  },
)
/**
 * Hide default directions endpoints (origin/destination markers and waypoints)
 * that Mapbox Directions adds by default.
 */
const hideDirectionsEndpoints = () => {
  if (!map.value) return
  const style = map.value.getStyle()
  if (!style || !style.layers) return
  style.layers.forEach((layer) => {
    const id = layer.id
    const isDirectionsEndpointOrWaypoint =
      id.startsWith('directions-waypoint') ||
      id.includes('origin') ||
      id.includes('destination') ||
      id.includes('waypoint')
    if (isDirectionsEndpointOrWaypoint && (layer.type === 'symbol' || layer.type === 'circle')) {
      try {
        map.value.setLayoutProperty(id, 'visibility', 'none')
      } catch {
        // Ignore style-layer timing issues while directions layers are initializing.
      }
    }
  })
}
/**
 * Adjust the line width of the directions route layers.
 *
 * @param {number} width - Desired line width in pixels.
 */
const adjustRouteLineWidth = (width = 2) => {
  if (!map.value) return
  const style = map.value.getStyle()
  if (!style || !style.layers) return
  style.layers
    .filter((layer) => layer.id.startsWith('directions-route'))
    .forEach((layer) => {
      try {
        map.value.setPaintProperty(layer.id, 'line-width', width)
      } catch {
        // Ignore style-layer timing issues while directions layers are initializing.
      }
    })
}
</script>
<template>
  <!--
    Map container.
    - ref="mapContainer": used by Mapbox GL JS as the container element.
    - class="restaurant-map": fixed-size, rounded container.
    - 'hide-directions-panel' class:
      Applied when props.showInstructions === false.
      Global CSS uses this class to collapse the `.mapbox-directions-instructions` element, hiding the
      written directions panel while keeping the route visible.
  -->
  <div
    ref="mapContainer"
    class="restaurant-map"
    :class="{ 'hide-directions-panel': !props.showInstructions }"
  ></div>
</template>
<style scoped>
/**
 * Map container styling.
 * - position: relative to ensure Mapbox's absolutely-positioned controls
 *   are positioned relative to this box, not the entire page.
 * - fixed height (400px) with full width.
 * - rounded corners and overflow hidden to clip the map + controls.
 */
.restaurant-map {
  display: block;
  position: relative;
  height: 400px;
  width: 100%;
  border-radius: 8px;
  overflow: hidden;
}
</style>
