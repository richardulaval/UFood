<script setup>
import { onMounted, onBeforeUnmount, ref, watch, computed } from 'vue'
import { getUserId, getUserById, getUserFavorites, followUser, unfollowUser } from '@/api/User'
import { getFavoriteListById, updateFavoriteList } from '@/api/Favorites'

import { useRoute } from 'vue-router'

import { getRestaurantById, getRestaurants } from '@/api/Restaurant'
import { getRestaurantVisits } from '@/api/Visits'
import { useVisitModal } from '@/composables/useVisitModal'
import { getGravatarUrl } from '@/utils/gravatar'
import RestaurantGrid from '@/components/RestaurantGrid.vue'
import NavSidePanel from '@/components/NavSidePanel.vue'
import FavoriteListPicker from '@/components/FavoriteListPicker.vue'
import { useAuth } from '@/composables/useAuth'
import UserCard from '@/components/UserCard.vue'
import SearchBar from '@/components/SearchBar.vue'
import { logUnexpectedError } from '@/api/api.js'

/**
 * Auth state
 *
 * `useAuth` is a shared composable that provides:
 *  - currentUser : ref with the logged-in user object, or null if logged out
 *
 * In User.vue:
 *  - `isLoggedIn` is used together with `profileUserId` to determine `isOwner`.
 *  - `isOwner` controls:
 *      - whether list management is allowed (add/rename/delete).
 *      - whether favorite icons / delete actions are available in grids.
 *      - whether follow/unfollow controls appear (for viewing other users).
 */
const { currentUser } = useAuth()
const isLoggedIn = computed(() => !!currentUser.value)

const followersList = ref([])
const followingList = ref([])
const seeFollowers = ref(false)
const followPageNumber = ref(0)

/**
 * Pagination state shared by both the "recently visited" view
 * and the "selected favorite list" view.
 */
const totalRestaurants = ref(0)
const pageNumber = ref(0)
const limitPerPage = 6

/**
 * Recently visited: full sorted list (by date desc).
 * visitItems is the slice for the current page (parent handles pagination).
 */
const resultsFound = ref(null)
const allVisitItems = ref([])
const visitItems = computed(() => {
  const start = pageNumber.value * limitPerPage
  return allVisitItems.value.slice(start, start + limitPerPage)
})

/**
 * Restaurants that belong to the currently selected favorite list
 * on the user profile page.
 */
const favoriteRestaurants = ref([])
const favoritesFound = ref(null)
const selectedListId = ref(null)
const selectedList = ref(null)

/**
 * Whether we are displaying:
 *  - true  -> recently visited restaurants
 *  - false -> restaurants from a selected favorite list
 */
const viewRecent = ref(true)

/**
 * favoriteIds: Set of restaurant IDs that belong to *any* favorite list
 * for this user.
 *
 * This is used only to display the filled/empty star state on the
 * "Recently visited" grid. The actual add/remove operations are done
 * on the Home and Restaurant pages, not here.
 */
const favoriteIds = ref(new Set())

/**
 * allFavoriteLists: raw favorite list objects for this user, as returned
 * by GET /unsecure/users/{userId}/favorites.
 *
 * We use this only to derive favoriteIds above so that stars are correct
 * on the "Recently visited" grid.
 */
const allFavoriteLists = ref([])

/**
 * Favorite picker modal state for the "Recently visited" grid.
 */
const isFavoriteModalOpen = ref(false)
const favoriteModalRestaurant = ref(null)
const favoriteSearchQuery = ref('')
const favoriteSearchSuggestions = ref([])
const isFavoriteSearchOpen = ref(false)
const isFavoriteSearchLoading = ref(false)
const favoriteSearchHighlightIndex = ref(-1)

const FAVORITE_SEARCH_MIN_QUERY_LENGTH = 2
const FAVORITE_SEARCH_DEBOUNCE_MS = 250
const FAVORITE_SEARCH_MAX_RESULTS = 6
const FAVORITE_SEARCH_CANDIDATE_MULTIPLIER = 4

let favoriteSearchDebounceTimer = null
let favoriteSearchRequestToken = 0
const favoriteSearchPlaceholder = ref('Search restaurants by name')

/**
 * Load all favorite lists for the current user and rebuild favoriteIds.
 * Called on mount and after any operation that might change favorites.
 */
const loadAllFavoriteLists = async () => {
  const data = await getUserFavorites(getUserId())
  allFavoriteLists.value = data.items ?? []
  const ids = new Set()
  for (const list of allFavoriteLists.value) {
    ;(list.restaurants ?? []).forEach((r) => ids.add(r.id))
  }
  favoriteIds.value = ids
}

/**
 * Profile context
 *
 * - route.params.id : the ID of the profile being viewed (if present).
 * - getUserId()     : the ID of the currently logged-in user.
 *
 * `profileUserId` is:
 *  - route.params.id if provided
 *  - otherwise, the logged-in user's ID (getUserId()).
 *
 * `isOwner` is true only when:
 *  - the user is logged in, and
 *  - profileUserId === getUserId().
 */
const route = useRoute()
const profileUserId = ref(getUserId())
const accountInfo = ref([])

const cleanQuotedString = (value) => {
  if (typeof value !== 'string') return value
  return value.replace(/^"|"$/g, '')
}

const resolveProfileUserId = () => route.params.id ?? getUserId()

const isOwner = computed(() => {
  if (!isLoggedIn.value) return false
  return profileUserId.value === getUserId()
})

/**
 * Default avatar image
 * Fallback when Gravatar returns null or the API call fails.
 * Uses Gravatar's identicon with a placeholder hash so it always loads.
 */
const DEFAULT_AVATAR =
  'https://gravatar.com/avatar/0000000000000000000000000000000000000000000000000000000000000000?d=identicon&s=200'

/**
 * Load display information for the profile user:
 *  - name
 *  - handle (derived from email)
 *  - score (rating)
 *  - avatarUrl (Gravatar from email, or default fallback)
 *
 * Falls back to minimal accountInfo if the API call fails.
 */
const loadAccountInfo = async () => {
  try {
    const user = await getUserById(profileUserId.value)
    const email = cleanQuotedString(user?.email)
    const avatarUrl = (await getGravatarUrl(email, { size: 200 })) ?? DEFAULT_AVATAR

    accountInfo.value = [
      {
        name: cleanQuotedString(user?.name) ?? 'Unknown user',
        userHandle: (email ?? 'unknown').split('@')[0],
        score: user?.rating ?? 0,
        avatarUrl,
      },
    ]
  } catch (error) {
    logUnexpectedError(error)
    accountInfo.value = [
      { name: 'Unknown user', userHandle: 'unknown', score: 0, avatarUrl: DEFAULT_AVATAR },
    ]
  }
}

/**
 * List navigation:
 * - onShowRecent: switch to "Recently visited" view.
 * - onSelectList: switch to a specific favorite list view.
 */
const onShowRecent = () => {
  viewRecent.value = true
  selectedListId.value = null
  pageNumber.value = 0
  totalRestaurants.value = allVisitItems.value.length
}

const onSelectList = (id) => {
  viewRecent.value = false
  selectedListId.value = id
  pageNumber.value = 0
}

/**
 * Called by NavSidePanel when a list's metadata changes (rename, etc.).
 * If that list is currently selected we reload its restaurants.
 */
const onUpdateList = async () => {
  if (selectedListId.value) {
    await loadSelectedListRestaurants(selectedListId.value)
  }
}

const clearFavoriteSearchResults = () => {
  favoriteSearchSuggestions.value = []
  isFavoriteSearchOpen.value = false
  favoriteSearchHighlightIndex.value = -1
}

const resetFavoriteSearch = () => {
  favoriteSearchQuery.value = ''
  clearFavoriteSearchResults()
  isFavoriteSearchLoading.value = false
  favoriteSearchRequestToken++

  if (favoriteSearchDebounceTimer) {
    clearTimeout(favoriteSearchDebounceTimer)
    favoriteSearchDebounceTimer = null
  }
}

const updateFavoriteSearchPlaceholder = () => {
  if (typeof window === 'undefined') return

  if (window.innerWidth <= 480) {
    favoriteSearchPlaceholder.value = ''
    return
  }

  if (window.innerWidth <= 768) {
    favoriteSearchPlaceholder.value = 'Search restaurants'
    return
  }

  favoriteSearchPlaceholder.value = 'Search restaurants by name'
}

/**
 * Reactively reload restaurants whenever the selected favorite list changes.
 */
watch(selectedListId, async (id) => {
  resetFavoriteSearch()
  if (!id) return
  await loadSelectedListRestaurants(id)
})

watch(viewRecent, () => {
  resetFavoriteSearch()
})

/**
 * React to navigation between different user profiles.
 *
 * When route.params.id changes:
 *  - recompute profileUserId
 *  - reload account info for the new profile
 *  - reload that user's visited restaurants
 */
watch(
  () => route.params.id,
  async () => {
    profileUserId.value = resolveProfileUserId()
    await loadAccountInfo()
    await loadVisitedRestaurants()
    await loadFollowers()
    await loadFollowing()
    await setInitialIsFollowing()
  },
)

/**
 * Load all restaurants for a given favorite list ID.
 *
 * This:
 *  - fetches the list (name, restaurant IDs, etc.)
 *  - fetches each restaurant object by ID
 *  - updates favoriteRestaurants + pagination counters
 *  - sets favoritesFound for the empty-state UI
 */
const loadSelectedListRestaurants = async (listId) => {
  selectedList.value = await getFavoriteListById(listId)

  const ids = new Set(selectedList.value.restaurants.map((k) => k.id))

  totalRestaurants.value = ids.size
  favoritesFound.value = totalRestaurants.value > 0

  const restaurantPromises = Array.from(ids).map((id) => getRestaurantById(id))
  favoriteRestaurants.value = await Promise.all(restaurantPromises)
}

const selectedListRestaurantIds = computed(
  () => new Set((selectedList.value?.restaurants ?? []).map((restaurant) => restaurant.id)),
)

const normalizeForSearch = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

const splitWords = (value) =>
  normalizeForSearch(value)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)

const computeSuggestionScore = (title, normalizedQuery) => {
  const normalizedTitle = normalizeForSearch(title)

  if (!normalizedTitle || !normalizedQuery) {
    return { bucket: 3, index: Number.POSITIVE_INFINITY, length: normalizedTitle.length }
  }

  if (normalizedTitle.startsWith(normalizedQuery)) {
    return { bucket: 0, index: 0, length: normalizedTitle.length }
  }

  if (splitWords(normalizedTitle).some((word) => word.startsWith(normalizedQuery))) {
    return {
      bucket: 1,
      index: normalizedTitle.indexOf(normalizedQuery),
      length: normalizedTitle.length,
    }
  }

  const containsIndex = normalizedTitle.indexOf(normalizedQuery)
  if (containsIndex !== -1) {
    return { bucket: 2, index: containsIndex, length: normalizedTitle.length }
  }

  return { bucket: 3, index: Number.POSITIVE_INFINITY, length: normalizedTitle.length }
}

const sortByRelevance = (items, query) => {
  const normalizedQuery = normalizeForSearch(query)
  if (!normalizedQuery) return items

  return [...items].sort((a, b) => {
    const scoreA = computeSuggestionScore(a.name, normalizedQuery)
    const scoreB = computeSuggestionScore(b.name, normalizedQuery)

    if (scoreA.bucket !== scoreB.bucket) return scoreA.bucket - scoreB.bucket
    if (scoreA.index !== scoreB.index) return scoreA.index - scoreB.index
    if (scoreA.length !== scoreB.length) return scoreA.length - scoreB.length
    return a.name.localeCompare(b.name)
  })
}

const searchRestaurantsForFavoriteList = async (query) => {
  const requestToken = ++favoriteSearchRequestToken
  isFavoriteSearchLoading.value = true

  try {
    const response = await getRestaurants({
      q: query,
      page: 0,
      limit: FAVORITE_SEARCH_MAX_RESULTS * FAVORITE_SEARCH_CANDIDATE_MULTIPLIER,
    })

    if (requestToken !== favoriteSearchRequestToken) return

    const restaurantIds = selectedListRestaurantIds.value
    favoriteSearchSuggestions.value = sortByRelevance(response.items ?? [], query)
      .filter((restaurant) => !restaurantIds.has(restaurant.id))
      .slice(0, FAVORITE_SEARCH_MAX_RESULTS)

    isFavoriteSearchOpen.value = true
    favoriteSearchHighlightIndex.value = favoriteSearchSuggestions.value.length > 0 ? 0 : -1
  } catch (error) {
    if (requestToken !== favoriteSearchRequestToken) return
    logUnexpectedError(error)
    clearFavoriteSearchResults()
  } finally {
    if (requestToken === favoriteSearchRequestToken) {
      isFavoriteSearchLoading.value = false
    }
  }
}

watch(favoriteSearchQuery, (value) => {
  const query = value.trim()

  if (favoriteSearchDebounceTimer) {
    clearTimeout(favoriteSearchDebounceTimer)
    favoriteSearchDebounceTimer = null
  }

  if (!selectedListId.value || query.length < FAVORITE_SEARCH_MIN_QUERY_LENGTH) {
    isFavoriteSearchLoading.value = false
    clearFavoriteSearchResults()
    return
  }

  favoriteSearchDebounceTimer = setTimeout(() => {
    searchRestaurantsForFavoriteList(query)
  }, FAVORITE_SEARCH_DEBOUNCE_MS)
})

const addRestaurantToSelectedList = async (restaurant) => {
  if (!selectedListId.value || !selectedList.value || !restaurant?.id) return
  if (selectedListRestaurantIds.value.has(restaurant.id)) return

  await updateFavoriteList(selectedListId.value, {
    name: selectedList.value.name,
    owner: selectedList.value.owner,
    restaurants: [...(selectedList.value.restaurants ?? []), { id: restaurant.id }],
  })

  resetFavoriteSearch()
  await loadSelectedListRestaurants(selectedListId.value)
  await loadAllFavoriteLists()
}

const onFavoriteSearchFocus = () => {
  if (favoriteSearchSuggestions.value.length > 0 || favoriteSearchQuery.value.trim().length > 0) {
    isFavoriteSearchOpen.value = true
  }
}

const onFavoriteSearchBlur = () => {
  setTimeout(() => {
    isFavoriteSearchOpen.value = false
    favoriteSearchHighlightIndex.value = -1
  }, 120)
}

const onFavoriteSearchKeydown = (event) => {
  if (!isFavoriteSearchOpen.value || favoriteSearchSuggestions.value.length === 0) {
    if (event.key === 'Escape') clearFavoriteSearchResults()
    return
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    favoriteSearchHighlightIndex.value =
      (favoriteSearchHighlightIndex.value + 1) % favoriteSearchSuggestions.value.length
    return
  }

  if (event.key === 'ArrowUp') {
    event.preventDefault()
    favoriteSearchHighlightIndex.value =
      (favoriteSearchHighlightIndex.value - 1 + favoriteSearchSuggestions.value.length) %
      favoriteSearchSuggestions.value.length
    return
  }

  if (event.key === 'Enter') {
    event.preventDefault()
    const restaurant = favoriteSearchSuggestions.value[favoriteSearchHighlightIndex.value]
    if (restaurant) addRestaurantToSelectedList(restaurant)
    return
  }

  if (event.key === 'Escape') {
    clearFavoriteSearchResults()
  }
}

const favoriteSearchEmptyMessage = computed(() => {
  const query = favoriteSearchQuery.value.trim()
  if (query.length < FAVORITE_SEARCH_MIN_QUERY_LENGTH || isFavoriteSearchLoading.value) return ''
  return favoriteSearchSuggestions.value.length === 0 ? 'No restaurants found to add' : ''
})

/**
 * Load all recent visit for this user.
 *
 * Fetches all visits (limit 1000), sorts by date desc, stores in allVisitItems.
 * Client-side pagination ensures consistent date order across pages.
 */
const loadVisitedRestaurants = async () => {
  try {
    const data = await getRestaurantVisits(profileUserId.value, {
      limit: 1000,
    })
    const items = (data.items ?? []).sort((a, b) => new Date(b.date) - new Date(a.date))
    resultsFound.value = items.length > 0
    totalRestaurants.value = items.length

    const restaurantIds = [...new Set(items.map((v) => v.restaurant_id))]
    const restaurantMap = {}
    await Promise.all(
      restaurantIds.map(async (id) => {
        restaurantMap[id] = await getRestaurantById(id)
      }),
    )

    allVisitItems.value = items.map((visit) => ({
      restaurant: restaurantMap[visit.restaurant_id],
      visit,
    }))
  } catch (error) {
    logUnexpectedError(error)
  }
}

/**
 * Handler for the trash icon inside the favorite-list grid.
 *
 * Behavior:
 *  - only used when a favorite list is selected on the profile page
 *  - removes the given restaurant ID from *that* list only
 *  - no confirmation dialog (immediate removal)
 *  - refreshes:
 *      - the current list grid
 *      - allFavoriteLists/favoriteIds (used by stars elsewhere)
 */
const onDeleteFromCurrentList = async (restaurantId) => {
  if (!selectedListId.value || !selectedList.value) return

  const current = selectedList.value.restaurants ?? []
  const updated = current.filter((r) => r.id !== restaurantId)

  await updateFavoriteList(selectedListId.value, {
    name: selectedList.value.name,
    owner: selectedList.value.owner,
    restaurants: updated,
  })

  await loadSelectedListRestaurants(selectedListId.value)
  await loadAllFavoriteLists()
}

/**
 * Follow/unfollow state (demo only).
 *
 * - isFollowing: local boolean with no backend persistence.
 * - toggleFollow: switches between Follow / Unfollow states.
 *
 * Only enabled when logged in and viewing another user's profile (not owner).
 */
const isFollowing = ref(false)

const setInitialIsFollowing = async () => {
  if (isOwner.value) {
    isFollowing.value = false
    return
  }

  try {
    const currentUser = await getUserById(getUserId())
    const following = currentUser?.following ?? []
    isFollowing.value = following.some((user) => user.id === profileUserId.value)
  } catch {
    isFollowing.value = false
  }
}

const toggleFollow = () => {
  if (!isLoggedIn.value) return

  if (!isFollowing.value) {
    followUserWithId(profileUserId.value)
  } else {
    unfollowUserWithId(profileUserId.value)
  }

  isFollowing.value = !isFollowing.value
}

const followUserWithId = async (userId) => {
  await followUser({
    id: userId,
  })
  await loadFollowing()
  await loadFollowers()
}

const unfollowUserWithId = async (userId) => {
  await unfollowUser(userId)
  await loadFollowing()
  await loadFollowers()
}

const loadFollowing = async () => {
  const response = await getUserById(profileUserId.value)

  followingList.value = await Promise.all(
    response.following.map(async (user) => ({
      ...user,
      avatarUrl: await getGravatarUrl(user.email),
    })),
  )

  followPageNumber.value = 0
}

const paginatedFollowingList = computed(() => {
  const start = followPageNumber.value * 10
  return followingList.value.slice(start, start + 10)
})

const loadFollowers = async () => {
  const response = await getUserById(profileUserId.value)

  followersList.value = await Promise.all(
    response.followers.map(async (user) => ({
      ...user,
      avatarUrl: await getGravatarUrl(user.email),
    })),
  )

  followPageNumber.value = 0
}

const paginatedFollowersList = computed(() => {
  const start = followPageNumber.value * 10
  return followersList.value.slice(start, start + 10)
})

const showFollowing = () => {
  seeFollowers.value = false
  followPageNumber.value = 0
}

const showFollowers = () => {
  seeFollowers.value = true
  followPageNumber.value = 0
}

/**
 * Open FavoriteListPicker when the user clicks the favorite star on a visit card.
 */
const onToggleFavorite = (restaurant) => {
  if (!isLoggedIn.value || !isOwner.value) return
  favoriteModalRestaurant.value = restaurant
  isFavoriteModalOpen.value = true
}

/**
 * Initial data load:
 *  - determine which profile is being viewed
 *  - load account info for that profile
 *  - load that user's recently visited restaurants
 *  - load the logged-in user's favorite lists metadata to compute favoriteIds
 */
onMounted(async () => {
  updateFavoriteSearchPlaceholder()
  window.addEventListener('resize', updateFavoriteSearchPlaceholder)

  const { onVisitCreated } = useVisitModal()
  onVisitCreated(loadVisitedRestaurants)

  profileUserId.value = resolveProfileUserId()
  await loadAccountInfo()
  await loadVisitedRestaurants()
  await loadAllFavoriteLists()
  await loadFollowing()
  await loadFollowers()
  await setInitialIsFollowing()
})

onBeforeUnmount(() => {
  if (favoriteSearchDebounceTimer) {
    clearTimeout(favoriteSearchDebounceTimer)
  }
  window.removeEventListener('resize', updateFavoriteSearchPlaceholder)
})

/**
 * Shared pagination handler:
 *  - updates pageNumber
 *  - scrolls to top
 *  - reloads visited restaurants
 *  - if a favorite list is selected, reloads that list as well
 */
const goToPage = (newPage) => {
  pageNumber.value = newPage
  window.scrollTo({
    top: 0,
    behavior: 'smooth',
  })
  if (!viewRecent.value && selectedListId.value) {
    loadSelectedListRestaurants(selectedListId.value)
  }
}

const goToFollowPage = (newPage) => {
  followPageNumber.value = newPage
  window.scrollTo({
    top: 0,
    behavior: 'smooth',
  })
}
</script>

<template>
  <section class="section">
    <div class="container">
      <!-- User account summary -->
      <section
        v-if="accountInfo && accountInfo.length > 0"
        class="columns is-vcentered box section-user-summary p-3 mb-5"
      >
        <div class="column">
          <article class="media is-align-items-center">
            <figure class="image avatar-container mr-5">
              <img
                class="avatar"
                :src="accountInfo[0]?.avatarUrl ?? DEFAULT_AVATAR"
                alt="User Avatar"
              />
            </figure>
            <div class="media-content">
              <div class="content">
                <h1 class="title is-3">{{ accountInfo[0].name }}</h1>
                <p class="subtitle is-5">@{{ accountInfo[0].userHandle }}</p>
              </div>
            </div>
          </article>
        </div>
        <div class="column">
          <div class="columns is-vcentered">
            <div class="column mr-5">
              <div class="field is-grouped is-justify-content-right has-text-warning">
                <div class="control">
                  <p class="subtitle is-1 has-text-warning">
                    <span class="icon p-5">
                      <i class="fas fa-solid fa-star"></i>
                    </span>
                    {{ accountInfo[0].score }}
                  </p>
                </div>
              </div>
            </div>
            <div class="column" v-if="!isOwner">
              <button
                class="button is-primary is-outlined is-rounded is-fullwidth"
                @click="toggleFollow"
              >
                <span class="icon">
                  <i :class="isFollowing ? 'fas fa-user-minus' : 'fas fa-user-plus'"></i>
                </span>
                <span>{{ isFollowing ? 'Unfollow' : 'Follow' }}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
      <section class="columns">
        <div class="column section-restaurant-lists box m-1">
          <div class="is-flex is-justify-content-flex-start restaurant-lists-inner">
            <NavSidePanel
              :is-owner="isOwner"
              :profile-user-id="profileUserId"
              :view-recent="viewRecent"
              :selected-list-id="selectedListId"
              @select-list="onSelectList"
              @select-recent="onShowRecent"
              @update-list="onUpdateList"
            />

            <div class="restaurant-list" v-if="viewRecent === true">
              <h3 class="title is-4">Recently visited</h3>
              <div v-if="resultsFound === true">
                <RestaurantGrid
                  :visit-items="visitItems"
                  :page-number="pageNumber"
                  :total-restaurants="totalRestaurants"
                  :limit-per-page="limitPerPage"
                  :show-visits="true"
                  :show-favorites="isOwner"
                  :favorite-ids="favoriteIds"
                  @update-page="goToPage"
                  @toggle-favorite="onToggleFavorite"
                />
              </div>
              <div v-else>
                <p class="mb-4">No recent visits found</p>
                <router-link
                  to="/"
                  class="button is-primary is-rounded has-background-link has-text-black"
                >
                  Return to home page
                </router-link>
              </div>
            </div>

            <!-- Selected favorite list -->
            <div v-else class="restaurant-list">
              <h3 class="title is-4">{{ selectedList?.name ?? 'Untitled' }}</h3>
              <div v-if="isOwner" class="favorite-list-search mb-5">
                <p class="favorite-list-search__label">Add a restaurant to this list</p>
                <div class="favorite-list-search__control">
                  <SearchBar
                    v-model="favoriteSearchQuery"
                    class="favorite-list-search__input"
                    :placeholder="favoriteSearchPlaceholder"
                    @focus="onFavoriteSearchFocus"
                    @blur="onFavoriteSearchBlur"
                    @keydown="onFavoriteSearchKeydown"
                  />

                  <div
                    v-if="isFavoriteSearchOpen"
                    class="favorite-list-search__dropdown"
                    role="listbox"
                    aria-label="Restaurant suggestions for this favorite list"
                  >
                    <div v-if="isFavoriteSearchLoading" class="favorite-list-search__state">
                      Searching...
                    </div>

                    <div v-else-if="favoriteSearchEmptyMessage" class="favorite-list-search__state">
                      {{ favoriteSearchEmptyMessage }}
                    </div>

                    <button
                      v-for="(restaurant, index) in favoriteSearchSuggestions"
                      v-else
                      :key="restaurant.id"
                      type="button"
                      class="favorite-list-search__item"
                      :class="{ 'is-active': index === favoriteSearchHighlightIndex }"
                      @mouseenter="favoriteSearchHighlightIndex = index"
                      @mousedown.prevent="addRestaurantToSelectedList(restaurant)"
                    >
                      <span class="favorite-list-search__name">{{ restaurant.name }}</span>
                      <span class="favorite-list-search__meta">
                        {{
                          restaurant.address ||
                          restaurant.genres?.slice(0, 2).join(', ') ||
                          'Restaurant'
                        }}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              <div v-if="favoritesFound === true">
                <RestaurantGrid
                  :restaurants="favoriteRestaurants"
                  :page-number="pageNumber"
                  :total-restaurants="totalRestaurants"
                  :limit-per-page="limitPerPage"
                  :show-visits="false"
                  :canBeDeleted="isOwner"
                  @update-page="goToPage"
                  @delete-from-list="onDeleteFromCurrentList"
                />
              </div>
              <div v-else>
                <p class="mb-4">No restaurants found</p>
                <router-link
                  to="/"
                  class="button is-primary is-rounded has-background-link has-text-black"
                >
                  Return to home page
                </router-link>
              </div>
            </div>
          </div>
        </div>

        <!-- Right column: following/followers  -->
        <div class="column is-one-quarter section-user-lists box m-1">
          <div class="tabs mb-0">
            <ul>
              <li
                @click="showFollowing"
                :class="{
                  'is-active': !seeFollowers,
                }"
              >
                <a>
                  <span class="icon is-small">
                    <i class="fas fa-solid fa-user-plus"></i>
                  </span>
                  <span class="is-hidden-tablet-only">Following</span>
                </a>
              </li>
              <li
                @click="showFollowers"
                :class="{
                  'is-active': seeFollowers,
                }"
              >
                <a>
                  <span class="icon is-small">
                    <i class="fas fa-solid fa-user-group"></i>
                  </span>
                  <span class="is-hidden-tablet-only">Followers</span>
                </a>
              </li>
            </ul>
          </div>
          <div class="mt-2">
            <UserCard
              v-if="!seeFollowers"
              :can-edit="isOwner"
              :users="paginatedFollowingList"
              :page-number="followPageNumber"
              :total-users="followingList.length"
              @remove-user-from-following="unfollowUserWithId"
              @update-page="goToFollowPage"
            />
            <div v-else>
              <p class="mb-2 is-flex is-justify-content-right">
                {{ followersList.length }} followers
              </p>
              <UserCard
                :can-edit="false"
                :users="paginatedFollowersList"
                :page-number="followPageNumber"
                :total-users="followersList.length"
                @update-page="goToFollowPage"
              />
            </div>
          </div>
        </div>
      </section>
    </div>

    <FavoriteListPicker
      v-if="favoriteModalRestaurant"
      v-model:open="isFavoriteModalOpen"
      :restaurant-id="favoriteModalRestaurant.id"
      :restaurant-name="favoriteModalRestaurant.name"
      @updated="loadAllFavoriteLists"
    />
  </section>
</template>

<style>
.avatar-container {
  width: 20%;
  min-width: 30px;
}

.avatar {
  border-radius: 50%;
  object-fit: cover;
}

/* Follow button: orange background, white text/icons on hover */
.section-user-summary .button.is-primary.is-outlined:hover {
  background-color: var(--bulma-link);
  border-color: var(--bulma-link);
  color: white;
}

.section-user-summary .button.is-primary.is-outlined:hover .icon,
.section-user-summary .button.is-primary.is-outlined:hover .icon i {
  color: white;
}

.section-user-lists .card {
  background-color: var(--bulma-primary);
  border-color: var(--bulma-primary);
}

.section-user-lists .card .card-content,
.section-user-lists .card p {
  color: var(--bulma-primary-soft);
}

.section-user-lists .tabs li a:hover {
  color: var(--bulma-link);
  border-color: var(--bulma-link);
}

.section-user-lists .tabs li a:hover .icon,
.section-user-lists .tabs li a:hover .icon i {
  color: var(--bulma-link);
}

.section-user-lists .tabs li.is-active a {
  color: var(--bulma-primary);
  border-color: var(--bulma-primary);
}

.section-user-lists .tabs li.is-active a .icon,
.section-user-lists .tabs li.is-active a .icon i {
  color: var(--bulma-primary);
}

/* User card button: hover = orange icon and border only */
.section-user-lists .card .button.is-primary.is-outlined {
  border-color: var(--bulma-primary-soft);
  color: var(--bulma-primary-soft);
}

.section-user-lists .card .button.is-primary.is-outlined:hover {
  background-color: transparent;
  border-color: var(--bulma-link);
  color: var(--bulma-link);
}

.section-user-lists .card .button.is-primary.is-outlined:hover .icon,
.section-user-lists .card .button.is-primary.is-outlined:hover .icon i {
  color: var(--bulma-link);
}

.restaurant-list {
  width: 70%;
}

.favorite-list-search {
  width: 100%;
  max-width: 32rem;
}

.favorite-list-search__label {
  margin-bottom: 0.5rem;
  font-weight: 600;
  color: var(--bulma-primary);
}

.favorite-list-search__control {
  position: relative;
}

.favorite-list-search__input {
  --sb-bg: white;
}

.favorite-list-search__dropdown {
  position: absolute;
  top: calc(100% + 0.4rem);
  left: 0;
  right: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  border: 1px solid color-mix(in srgb, var(--bulma-primary), white 70%);
  border-radius: 0.75rem;
  background: white;
  box-shadow: 0 16px 32px rgba(17, 24, 39, 0.12);
  overflow: hidden;
}

.favorite-list-search__state {
  padding: 0.9rem 1rem;
  color: color-mix(in srgb, var(--bulma-primary), white 20%);
}

.favorite-list-search__item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.2rem;
  width: 100%;
  padding: 0.9rem 1rem;
  border: 0;
  background: white;
  text-align: left;
  cursor: pointer;
}

.favorite-list-search__item + .favorite-list-search__item {
  border-top: 1px solid color-mix(in srgb, var(--bulma-primary), white 85%);
}

.favorite-list-search__item:hover,
.favorite-list-search__item.is-active {
  background: color-mix(in srgb, var(--bulma-link), white 88%);
}

.favorite-list-search__name {
  font-weight: 700;
  color: var(--bulma-primary);
}

.favorite-list-search__meta {
  font-size: 0.9rem;
  color: color-mix(in srgb, var(--bulma-primary), white 30%);
  white-space: normal;
}

@media screen and (max-width: 768px) {
  .restaurant-list {
    width: 100%;
  }

  .favorite-list-search {
    max-width: 100%;
  }

  .restaurant-lists-inner {
    position: relative;
    padding-left: 3.5rem;
  }
}

@media screen and (max-width: 415px) {
  .section-restaurant-lists {
    background-color: var(--bulma-primary-soft);
    min-width: 0;
    overflow-x: hidden;
  }

  .restaurant-lists-inner {
    padding-left: 3.5rem;
    min-width: 0;
  }

  .restaurant-list {
    min-width: 0;
    overflow-x: hidden;
  }

  .favorite-list-search {
    max-width: 100%;
  }

  .restaurant-list .grid-auto {
    grid-template-columns: 1fr;
    min-width: 0;
    justify-items: center;
  }

  .restaurant-list .grid-auto-item {
    min-width: 0;
  }

  .restaurant-list .card-auto .card-content {
    min-width: 0;
    overflow: hidden;
  }
}
</style>
