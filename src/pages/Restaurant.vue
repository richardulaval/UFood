<script setup>
import { onMounted, ref, watch, computed } from 'vue'
import { useRoute } from 'vue-router'
import { getRestaurantById } from '@/api/Restaurant'
import { getUserId, getUserFavorites } from '@/api/User'
import { formatRating, formatPrice } from '@/utils/FormatRestaurantInfo'
import { getCurrentLocation } from '@/utils/GeoLocation'
import RestaurantPhotoCarousel from '@/components/RestaurantPhotoCarousel.vue'
import RestaurantMap from '@/components/RestaurantMap.vue'
import FavoriteListPicker from '@/components/FavoriteListPicker.vue'
import { useAuth } from '@/composables/useAuth'
import { useVisitModal } from '@/composables/useVisitModal'
import { logUnexpectedError } from '@/api/api.js'

/**
 * Auth state
 *
 * `useAuth` is a shared composable that provides:
 *  - currentUser : ref with the logged-in user object, or null if logged out
 *
 * In Restaurant.vue:
 *  - `isLoggedIn` controls:
 *      - whether favorites are loaded from the API
 *      - whether the favorite heart icon and "Log a visit" button are shown
 *      - whether the FavoriteListPicker can be opened
 */
const { currentUser } = useAuth()
const isLoggedIn = computed(() => !!currentUser.value)
const { openModal } = useVisitModal()

/**
 * User location used as the origin for directions.
 * Defaults to Université Laval coordinates until the user allows geolocation.
 */
const userLocation = ref({ lng: -71.275, lat: 46.781 })

/**
 * Controls visibility of the Mapbox written directions panel.
 */
const showInstructions = ref(true)

/**
 * Indicates whether a route has ever been requested.
 */
const hasRoute = ref(false)

/**
 * Toggle for instructions panel.
 */
const toggleInstructions = () => {
  showInstructions.value = !showInstructions.value
}

/**
 * Trigger for (re)drawing the route in RestaurantMap.
 */
const directionsTrigger = ref(0)

/**
 * Route and restaurant data.
 */
const restaurant = ref(null)
const route = useRoute()

/**
 * Favorite state for this restaurant:
 *  - favoriteIds: all restaurant IDs that are in any favorite list
 *  - isFavorite: derived flag for the current restaurant
 */
const favoriteIds = ref(new Set())
const isFavorite = ref(false)

/**
 * Modal state for FavoriteListPicker.
 */
const isFavoriteModalOpen = ref(false)

/**
 * Load all favorite lists and rebuild favoriteIds, then update isFavorite
 * for the current restaurant (if already loaded).
 */
const loadFavorites = async () => {
  if (!isLoggedIn.value) {
    favoriteIds.value = new Set()
    isFavorite.value = false
    return
  }
  const data = await getUserFavorites(getUserId())
  const lists = data.items ?? []
  const ids = new Set()
  for (const list of lists) {
    ;(list.restaurants ?? []).forEach((r) => ids.add(r.id))
  }
  favoriteIds.value = ids
  if (restaurant.value) {
    isFavorite.value = favoriteIds.value.has(restaurant.value.id)
  }
}

/**
 * Open the FavoriteListPicker modal.
 * The picker lets the user add/remove this restaurant to/from multiple lists.
 */
const openFavoriteModal = () => {
  if (!isLoggedIn.value || !restaurant.value) return
  isFavoriteModalOpen.value = true
}

/**
 * Called after FavoriteListPicker has saved changes.
 * We reload favorites so the local isFavorite flag and the star
 * appearance stay in sync with the server.
 */
const onFavoritesUpdated = async () => {
  await loadFavorites()
}

/**
 * Load a restaurant by its ID (route param).
 */
const loadRestaurant = async (restaurantId) => {
  if (!restaurantId) return

  try {
    restaurant.value = await getRestaurantById(restaurantId)
  } catch (error) {
    logUnexpectedError(error)
  }
}

/**
 * Initial load:
 *  - restaurant data (from route.params.name)
 *  - favorites (if logged in), to set isFavorite.
 */
onMounted(async () => {
  try {
    loadRestaurant(route.params.name)
    restaurant.value = await getRestaurantById(route.params.name)
    await loadFavorites()
  } catch (error) {
    logUnexpectedError(error)
  }
})

/**
 * Reload restaurant data when the route param changes.
 * Also recomputes favorite state for the newly loaded restaurant.
 */
watch(
  () => route.params.name,
  (newRestaurantId, oldRestaurantId) => {
    if (newRestaurantId !== oldRestaurantId) {
      loadRestaurant(newRestaurantId)
    }
  },
)

/**
 * React to login/logout state changes.
 *
 * When auth state changes, we:
 *  - reload favorites so the heart icon and isFavorite flag
 *    stay in sync with the current user (or lack thereof).
 */
watch(isLoggedIn, async () => {
  await loadFavorites()
})

/**
 * Handler for the "Directions" button.
 *
 * 1. Try to get user's current location.
 * 2. Increment directionsTrigger to ask RestaurantMap to draw the route.
 * 3. Set hasRoute = true to:
 *    - Show the Show/Hide directions button.
 *    - Enable map interactions in RestaurantMap (Option 2).
 */
const onDirectionsClick = async () => {
  try {
    userLocation.value = await getCurrentLocation()
  } catch {
    // Keep default Université Laval location if geolocation fails.
  } finally {
    directionsTrigger.value += 1
    hasRoute.value = true
  }
}
</script>

<template>
  <div class="section section-no-top">
    <div class="box">
      <div class="columns is-vcentered mb-2">
        <div class="column is-narrow">
          <h3 class="title is-4 mb-0">{{ restaurant?.name }}</h3>
        </div>
        <div class="column is-narrow restaurant-header-info restaurant-header-info-gap">
          <p class="subtitle is-6 mb-0">{{ formatPrice(restaurant?.price_range) }}</p>
          <p class="subtitle is-6 mb-0">|</p>
          <p class="subtitle is-6 mb-0">{{ restaurant?.genres?.join(', ') ?? '' }}</p>
        </div>
        <div class="column is-narrow restaurant-header-stars">
          <span class="stars">
            <i
              v-for="(iconClass, index) in formatRating(restaurant?.rating)"
              :key="index"
              :class="iconClass"
            />
          </span>
        </div>
      </div>
      <div class="columns is-vcentered">
        <div class="column">
          <p class="subtitle is-6 mb-1">{{ restaurant?.tel }}</p>
          <p class="subtitle is-6 mb-0">{{ restaurant?.address }}</p>
        </div>
        <div class="column is-narrow">
          <div class="buttons are-small">
            <!-- Favorite heart icon: only when logged in -->
            <span
              v-if="restaurant && isLoggedIn"
              class="favorite-heart-circle"
              @click="openFavoriteModal"
            >
              <i :class="isFavorite ? 'fas fa-heart' : 'far fa-heart'"></i>
            </span>

            <button class="button" @click="onDirectionsClick">Directions</button>

            <!-- Log a visit: only when logged in -->
            <button
              v-if="isLoggedIn"
              class="button"
              @click="openModal(restaurant?.id, restaurant?.name)"
            >
              Log a visit
            </button>
          </div>
        </div>
      </div>
    </div>

    <RestaurantPhotoCarousel
      :key="restaurant?.name"
      :photos="restaurant?.pictures"
      :restaurant-name="restaurant?.name"
    />

    <div class="columns">
      <div class="column is-half">
        <div class="box">
          <h4 class="title is-5 mb-4">Opening hours</h4>
          <table class="table is-fullwidth is-striped">
            <tbody>
              <tr v-for="(time, day) in restaurant?.opening_hours" :key="day">
                <td class="is-capitalized">{{ day }}</td>
                <td>{{ time ? time : 'Closed' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="column is-half">
        <div class="box">
          <h4 class="title is-5 mb-4">Map</h4>
          <!-- Only shown once a route has been requested -->
          <button v-if="hasRoute" class="button is-small is-light mb-2" @click="toggleInstructions">
            {{ showInstructions ? 'Hide directions' : 'Show directions' }}
          </button>
          <RestaurantMap
            :address="restaurant?.address"
            :user-location="userLocation"
            :directions-trigger="directionsTrigger"
            :show-instructions="showInstructions"
            :directions-enabled="hasRoute"
          />
        </div>
      </div>
    </div>
    <FavoriteListPicker
      v-if="restaurant && isLoggedIn && isFavoriteModalOpen"
      v-model:open="isFavoriteModalOpen"
      :restaurant-id="restaurant.id"
      :restaurant-name="restaurant.name"
      @updated="onFavoritesUpdated"
    />
  </div>
</template>

<style scoped>
.restaurant-header-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-left: 0;
}

@media (min-width: 769px) {
  .restaurant-header-info-gap {
    margin-left: 2rem;
  }
}

.restaurant-header-stars {
  margin-left: auto;
}

.favorite-heart-circle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: var(--bulma-primary);
  cursor: pointer;

  line-height: 2;
  font-size: 1.3rem;

  transition:
    color 0.15s ease-in-out,
    border-color 0.15s ease-in-out,
    background-color 0.15s ease-in-out,
    transform 0.1s ease-in-out;
}

.favorite-heart-circle:hover {
  background-color: transparent;
  color: var(--bulma-link);
}
</style>
