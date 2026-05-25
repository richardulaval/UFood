<script setup>
import { onMounted, watch, ref, computed } from 'vue'
import { getRestaurants } from '@/api/Restaurant'
import { getRestaurantVisits } from '@/api/Visits'
import { useVisitModal } from '@/composables/useVisitModal'
import { getUserId, getUserFavorites } from '@/api/User'
import RestaurantGrid from '@/components/RestaurantGrid.vue'
import HomeRestaurantMap from '@/components/HomeRestaurantMap.vue'
import SearchBar from '@/components/SearchBar.vue'
import FavoriteListPicker from '@/components/FavoriteListPicker.vue'
import { clickOutsideToClose } from '@/composables/ClickOutsideToClose'
import { formatPrice } from '@/utils/FormatRestaurantInfo'
import { useAuth } from '@/composables/useAuth'
import { logUnexpectedError } from '@/api/api.js'
import { useUserLocation } from '@/composables/useUserLocation'

/**
 * Auth state
 *
 * `useAuth` is a shared composable that provides:
 *  - currentUser : ref with the logged-in user object, or null if logged out
 *
 * In Home.vue:
 *  - `isLoggedIn` controls:
 *      - whether visits/favorites are loaded from the API
 *      - whether visited badges and favorite stars are shown
 *      - whether clicking the favorite star opens the picker
 */
const { currentUser } = useAuth()
const isLoggedIn = computed(() => !!currentUser.value)

/**
 * Main restaurant search results shown on the home page.
 */
const restaurants = ref([])

/**
 * Set of restaurant IDs the current user has visited.
 * Used to show the "visited" badge in RestaurantGrid.
 */
const visitedIds = ref(new Set())

/**
 * Pagination state for the home grid.
 */
const totalRestaurants = ref(0)
const pageNumber = ref(0)
const limitPerPage = 12

/**
 * Grid / map view toggle and search + filters.
 */
const viewMode = ref('grid')
const searchQuery = ref('')
const genres = ref(new Set())
const selectedPrice = ref([])
const selectedGenres = ref([])
const isPriceOpen = ref(false)
const isGenreOpen = ref(false)
const priceDropdown = ref(null)
const genreDropdown = ref(null)

const { resolvedUserLocation: userLocation, refreshUserLocation } = useUserLocation()

/**
 * favoriteIds:
 *  - Set of restaurant IDs that belong to *any* favorite list
 *    for the current user.
 *  - Used by RestaurantGrid to render the favorite star:
 *      - filled (fas fa-star)   if id ∈ favoriteIds
 *      - outline (far fa-star) if id ∉ favoriteIds
 */
const favoriteIds = ref(new Set())

/**
 * allFavoriteLists:
 *  - Raw favorite list objects for this user as returned by
 *    GET /unsecure/users/{userId}/favorites.
 *  - On the home page we do not edit lists directly; we only use
 *    this data to compute favoriteIds and to let FavoriteListPicker
 *    know what lists exist.
 */
const allFavoriteLists = ref([])

/**
 * Favorite picker modal state:
 *  - isFavoriteModalOpen: controls visibility of FavoriteListPicker.
 *  - favoriteModalRestaurant: restaurant currently being edited
 *    (added/removed from lists) via the picker.
 *
 * The actual add/remove operations are performed inside
 * FavoriteListPicker; Home.vue just provides the restaurant info
 * and refreshes local state after changes.
 */
const isFavoriteModalOpen = ref(false)
const favoriteModalRestaurant = ref(null)

/**
 * Fetch restaurants based on current search, filters, and view mode.
 * When in "map" mode, we fetch all results (limit = totalRestaurants)
 * so RestaurantMap can render everything.
 */
const loadRestaurants = async () => {
  try {
    const isMap = viewMode.value === 'map'
    const data = await getRestaurants({
      q: searchQuery.value,
      price_range: selectedPrice.value.length ? selectedPrice.value.join(',') : undefined,
      genres: selectedGenres.value.length ? selectedGenres.value.join(',') : undefined,
      page: isMap ? 0 : pageNumber.value,
      limit: isMap ? 1000 : limitPerPage,
    })
    restaurants.value = data.items
    totalRestaurants.value = data.total
  } catch (error) {
    logUnexpectedError(error, 'Error loading restaurants:')
  }
}

/**
 * Load all available genres for the filters.
 */
const loadFilterOptions = async () => {
  try {
    const data = await getRestaurants({ limit: totalRestaurants.value })
    data.items.forEach((item) => {
      item.genres.forEach((genre) => genres.value.add(genre))
    })
  } catch (error) {
    logUnexpectedError(error)
  }
}

/**
 * Load the user's visit history to highlight visited restaurants
 * in the grid.
 */
const loadVisits = async () => {
  if (!isLoggedIn.value) {
    visitedIds.value = new Set()
    return
  }
  try {
    const data = await getRestaurantVisits(getUserId(), { limit: 1000 })
    visitedIds.value = new Set(data.items.map((v) => v.restaurant_id))
  } catch (error) {
    logUnexpectedError(error)
  }
}

/**
 * Load all favorite lists for the current user and rebuild favoriteIds.
 *
 * This does *not* modify the lists; it only:
 *  - stores the lists in allFavoriteLists (for the picker)
 *  - builds favoriteIds so stars in RestaurantGrid can be rendered.
 */
const loadFavorites = async () => {
  if (!isLoggedIn.value) {
    favoriteIds.value = new Set()
    allFavoriteLists.value = []
    return
  }
  try {
    const data = await getUserFavorites(getUserId())
    allFavoriteLists.value = data.items ?? []
    const ids = new Set()
    for (const list of allFavoriteLists.value) {
      ;(list.restaurants ?? []).forEach((r) => ids.add(r.id))
    }
    favoriteIds.value = ids
  } catch (error) {
    logUnexpectedError(error, 'Error loading favorites:')
  }
}

/**
 * Initial data load when the home page is mounted:
 *  - restaurants (according to filters)
 *  - visits (for the visited badge)
 *  - genres for filters
 *  - favorites metadata (for favoriteIds / stars and picker)
 */
onMounted(async () => {
  const { onVisitCreated } = useVisitModal()
  onVisitCreated(loadVisits)

  loadRestaurants()
  loadVisits()
  loadFilterOptions()
  loadFavorites()

  try {
    await refreshUserLocation({ preserveLabelOnFailure: true })
  } catch {
    // Keep the shared fallback location when geolocation is unavailable or denied.
  }
})

/**
 * Re-load restaurants whenever search, filters, or view mode change.
 */
watch(
  [searchQuery, selectedPrice, selectedGenres, viewMode],
  () => {
    pageNumber.value = 0
    loadRestaurants()
  },
  { deep: true },
)

/**
 * React to login/logout state changes.
 *
 * When auth state changes, we:
 *  - reload visits (visited badges)
 *  - reload favorites (favoriteIds + FavoriteListPicker lists)
 *
 * This keeps the UI in sync if the user logs in or out while on Home.
 */
watch(
  isLoggedIn,
  async () => {
    await loadVisits()
    await loadFavorites()
  },
  { immediate: false },
)

/**
 * Pagination handler for the grid view.
 */
const goToPage = (newPage) => {
  pageNumber.value = newPage
  window.scrollTo({
    top: 0,
    behavior: 'smooth',
  })
  loadRestaurants()
}

/**
 * Toggle filter dropdowns so only one is open at a time.
 */
const togglePriceDropdown = () => {
  isPriceOpen.value = !isPriceOpen.value
  if (isPriceOpen.value) isGenreOpen.value = false
}

const toggleGenreDropdown = () => {
  isGenreOpen.value = !isGenreOpen.value
  if (isGenreOpen.value) isPriceOpen.value = false
}

/**
 * Close filter dropdowns when clicking outside.
 */
clickOutsideToClose([priceDropdown, genreDropdown], () => {
  isPriceOpen.value = false
  isGenreOpen.value = false
})

/**
 * Filter helpers.
 */
const removePriceFilter = (price) => {
  selectedPrice.value = selectedPrice.value.filter((p) => p !== price)
}

const removeGenreFilter = (genre) => {
  selectedGenres.value = selectedGenres.value.filter((g) => g !== genre)
}

/**
 * Called after FavoriteListPicker finishes updating the user's lists.
 *
 * We simply reload favorites so:
 *  - favoriteIds is up to date
 *  - stars in the grid reflect the new state.
 */
const onFavoritesUpdated = async () => {
  await loadFavorites()
}

/**
 * Star click handler on the home page.
 *
 * Behavior:
 *  - When the user clicks the star on a restaurant card:
 *      - we open FavoriteListPicker
 *      - the picker shows all lists and which ones currently contain this restaurant
 *      - the user can add/remove the restaurant to/from multiple lists at once
 *
 * The actual list updates (calls to updateFavoriteList) happen inside
 * FavoriteListPicker. Home.vue only:
 *  - passes restaurant.id / restaurant.name
 *  - refreshes favorites via onFavoritesUpdated once the picker emits "updated".
 */
const toggleFavoriteOnHome = (restaurant) => {
  if (!isLoggedIn.value) return // no-op if not logged in
  favoriteModalRestaurant.value = restaurant
  isFavoriteModalOpen.value = true
}
</script>

<template>
  <section class="section">
    <div class="container">
      <h1 class="title has-text-centered accent">Restaurants</h1>

      <SearchBar v-model="searchQuery" placeholder="Search for a restaurant" />

      <div class="field is-grouped is-justify-content-flex-end">
        <div class="control">
          <div class="dropdown" :class="{ 'is-active': isPriceOpen }" ref="priceDropdown">
            <div class="dropdown-trigger">
              <button class="button is-small" @click="togglePriceDropdown">
                <span>Price</span>
                <span class="ml-2">
                  <i class="fas fa-angle-down accent"></i>
                </span>
              </button>
            </div>

            <div class="dropdown-menu align-dropdown-right">
              <div class="dropdown-content">
                <label class="dropdown-item" v-for="price in 5" :key="price">
                  <input type="checkbox" :value="price" v-model="selectedPrice" />
                  {{ formatPrice(price) }}
                </label>
              </div>
            </div>
          </div>
        </div>

        <div class="control">
          <div class="dropdown" :class="{ 'is-active': isGenreOpen }" ref="genreDropdown">
            <div class="dropdown-trigger">
              <button class="button is-small" @click="toggleGenreDropdown">
                <span>Genres</span>
                <span><i class="fas fa-angle-down accent"></i></span>
              </button>
            </div>

            <div class="dropdown-menu align-dropdown-right">
              <div class="dropdown-content">
                <label class="dropdown-item" v-for="genre in genres" :key="genre">
                  <input type="checkbox" :value="genre" v-model="selectedGenres" />
                  {{ genre }}
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div
        v-if="selectedPrice.length || selectedGenres.length"
        class="tags is-justify-content-flex-end mb-5"
        style="width: 100%"
      >
        <span v-for="price in selectedPrice" :key="'price-' + price" class="tag">
          {{ formatPrice(price) }}
          <button class="delete is-small" @click="removePriceFilter(price)"></button>
        </span>

        <span v-for="genre in selectedGenres" :key="genre" class="tag">
          {{ genre }}
          <button class="delete is-small" @click="removeGenreFilter(genre)"></button>
        </span>
      </div>

      <div class="tabs is-small is-toggle">
        <ul>
          <li :class="{ 'is-active': viewMode === 'grid' }">
            <a @click="viewMode = 'grid'">
              <span class="icon is-small"><i class="fas fa-th"></i></span>
            </a>
          </li>
          <li :class="{ 'is-active': viewMode === 'map' }">
            <a @click="viewMode = 'map'">
              <span class="icon is-small"><i class="fas fa-map"></i></span>
            </a>
          </li>
        </ul>
      </div>

      <div v-if="viewMode === 'grid'">
        <RestaurantGrid
          :restaurants="restaurants"
          :page-number="pageNumber"
          :total-restaurants="totalRestaurants"
          :limit-per-page="limitPerPage"
          :show-visited="isLoggedIn"
          :visited-ids="visitedIds"
          :show-favorites="isLoggedIn"
          :favorite-ids="favoriteIds"
          @update-page="goToPage"
          @toggle-favorite="toggleFavoriteOnHome"
        />
      </div>

      <div v-else>
        <HomeRestaurantMap :restaurants="restaurants" :user-location="userLocation" />
      </div>
    </div>

    <FavoriteListPicker
      v-if="favoriteModalRestaurant"
      v-model:open="isFavoriteModalOpen"
      :restaurant-id="favoriteModalRestaurant.id"
      :restaurant-name="favoriteModalRestaurant.name"
      @updated="onFavoritesUpdated"
    />
  </section>
</template>
