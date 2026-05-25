<script setup>
import logo from '@/assets/images/UFood_Logo_10.png'

import { onMounted, onBeforeUnmount, ref, watch, computed } from 'vue'
import { getGravatarUrl } from '@/utils/gravatar'
import { useRouter, useRoute } from 'vue-router'
import { initNavbar } from '@/composables/initNavbar.js'
import { clickOutsideToClose } from '@/composables/ClickOutsideToClose'
import SearchBar from '@/components/SearchBar.vue'
import { getRestaurants } from '@/api/Restaurant'
import { searchUsers } from '@/api/User'
import { useAuth } from '@/composables/useAuth'
import { useUserLocation } from '@/composables/useUserLocation'
import { logUnexpectedError } from '@/api/api.js'

const router = useRouter()
const route = useRoute()

const { userLocationLabel, isLocatingUser, refreshUserLocation } = useUserLocation()

/**
 * Handles click on location button
 * @returns {Promise<void>}
 */
const handleLocationClick = async () => {
  try {
    await refreshUserLocation()
  } catch (error) {
    void error
  }
}

/**
 * Global auth state for the navbar.
 *
 * `useAuth` is a shared composable that exposes:
 *  - currentUser   : ref with the logged-in user object, or null if logged out
 *  - logout()      : clears currentUser (logs out)
 *
 * In this component:
 *  - `isLoggedIn` is used to:
 *      - toggle between the "Login" button and the user dropdown.
 *      - control whether user search results are shown in the search bar.
 */
const { currentUser, logout } = useAuth()

/**
 * Convenience flag for template logic.
 * true  -> user is logged in
 * false -> user is logged out
 */
const isLoggedIn = computed(() => !!currentUser.value)

/**
 * Gravatar URL for the logged-in user (navbar).
 * Updated when currentUser changes.
 */
const navbarAvatarUrl = ref(null)

watch(
  currentUser,
  async (user) => {
    if (!user?.email) {
      navbarAvatarUrl.value = null
      return
    }
    navbarAvatarUrl.value = (await getGravatarUrl(user.email, { size: 40 })) ?? null
  },
  { immediate: true },
)

const navbarRef = ref(null)

let cleanupNavbar = () => {}
let closeNavbar = () => {}

/*
Navbar search state
- navSearchQuery : what the user types
- suggestions : dropdown list of suggestions
- isSearchOpen : show/hide the dropdown
- isSearching : Showing loading indicator
- highlightedIndex : keyboard-selected row
 */
const navSearchQuery = ref('')
const suggestions = ref([])
const isSearchOpen = ref(false)
const isSearching = ref(false)
const highlightedIndex = ref(-1)

/*
Search tuning
- MIN_QUERY_LENGHT : avoids noisy API calls on tiny input
- SEARCH_DEBOUNCE_MS : avoids API call on every keystroke
- MAX_RESTAURANTS : controls number of restaurants in suggestions (dropdown size)
- MAX_USERS : controls number of users in suggestions (dropdown size)
- *_CANDIDATE_MULTIPLIER : fetch a larger pool then rank client-side for better relevance
 */
const MIN_QUERY_LENGTH = 2
const SEARCH_DEBOUNCE_MS = 250
const MAX_RESTAURANTS = 5
const MAX_USERS = 5
const RESTAURANT_CANDIDATE_MULTIPLIER = 6
const USER_CANDIDATE_MULTIPLIER = 4

let debounceTimer = null
let activeRequestToken = 0 // protects against stale async responses

/*
To close the dropdown (UI)
 */
const closeSearchDropdown = () => {
  isSearchOpen.value = false
  highlightedIndex.value = -1
}

/*
To clear the suggestions and close the dropdown
 */
const clearSearchResults = () => {
  suggestions.value = []
  closeSearchDropdown()
}

/*
To clear user input in searchbar
 */
const resetSearchInput = () => {
  navSearchQuery.value = ''
  clearSearchResults()
  isSearching.value = false
  activeRequestToken++

  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
}

const setHighlightedIndex = (index) => {
  highlightedIndex.value = index
}

/*
Normalize restaurant to help presentation
 */
const mapRestaurants = (restaurant, index) => ({
  key: `restaurant-${restaurant.id ?? index}`,
  type: 'restaurant',
  title: restaurant.name ?? 'Unnamed restaurant',
  subtitle: Array.isArray(restaurant.genres)
    ? restaurant.genres.slice(0, 2).join(',')
    : 'Restaurant',
  raw: restaurant,
})

/*
Normalize user to help presentation
 */
const cleanQuotedString = (value) => {
  if (typeof value !== 'string') return value
  return value.replace(/^"|"$/g, '')
}

const mapUsers = (user, index) => ({
  key: `user-${user.id ?? index}`,
  type: 'user',
  title: cleanQuotedString(user.name) ?? 'Unknown user',
  subtitle: cleanQuotedString(user.email) ?? 'User',
  raw: user,
})

/*
Normalize search text for robust matching:
- lowercase
- remove accents/diacritics
- trim spaces
 */
const normalizeForSearch = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

/*
Split a title into words for "word starts with query" matching.
 */
const splitWords = (value) =>
  normalizeForSearch(value)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)

/*
Relevance buckets used for autocomplete sorting:
0: title starts with query      (best)
1: any word starts with query
2: title contains query
3: no match                     (worst)
 */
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

/*
Sort suggestions by relevance, then tie-break by earlier match position,
shorter title, and finally alphabetical order.
 */
const sortByRelevance = (items, query) => {
  const normalizedQuery = normalizeForSearch(query)
  if (!normalizedQuery) return items

  return [...items].sort((a, b) => {
    const scoreA = computeSuggestionScore(a.title, normalizedQuery)
    const scoreB = computeSuggestionScore(b.title, normalizedQuery)

    if (scoreA.bucket !== scoreB.bucket) return scoreA.bucket - scoreB.bucket
    if (scoreA.index !== scoreB.index) return scoreA.index - scoreB.index
    if (scoreA.length !== scoreB.length) return scoreA.length - scoreB.length
    return a.title.localeCompare(b.title)
  })
}

const fetchSuggestions = async (query) => {
  const requestToken = ++activeRequestToken
  isSearching.value = true

  try {
    const [restaurantsResult, usersResult] = await Promise.allSettled([
      getRestaurants({
        q: query,
        page: 0,
        limit: MAX_RESTAURANTS * RESTAURANT_CANDIDATE_MULTIPLIER,
      }),
      searchUsers({
        q: query,
        page: 0,
        limit: MAX_USERS * USER_CANDIDATE_MULTIPLIER,
      }),
    ])

    // Ignore stale async responses
    if (requestToken !== activeRequestToken) return

    const restaurantItems =
      restaurantsResult.status === 'fulfilled'
        ? sortByRelevance((restaurantsResult.value?.items ?? []).map(mapRestaurants), query).slice(
            0,
            MAX_RESTAURANTS,
          )
        : []

    // Only include user results when logged in
    const userItems =
      isLoggedIn.value && usersResult.status === 'fulfilled'
        ? sortByRelevance((usersResult.value?.items ?? []).map(mapUsers), query).slice(0, MAX_USERS)
        : []

    suggestions.value = [...restaurantItems, ...userItems]
    isSearchOpen.value = suggestions.value.length > 0
    highlightedIndex.value = -1
  } catch (error) {
    if (requestToken !== activeRequestToken) return
    logUnexpectedError(error, 'Error loading navbar suggestion:')
    clearSearchResults()
  } finally {
    if (requestToken === activeRequestToken) {
      isSearching.value = false
    }
  }
}

/*
This watch exists for :
- listen to typing
- debounce API calls
- clear dropdown when query is too short
 */
watch(navSearchQuery, (value) => {
  const query = value.trim()

  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }

  if (query.length < MIN_QUERY_LENGTH) {
    isSearching.value = false
    clearSearchResults()
    return
  }

  debounceTimer = setTimeout(() => {
    fetchSuggestions(query)
  }, SEARCH_DEBOUNCE_MS)
})

/*
This watch exists for clearing the user input in the nav search bar
 */
watch(
  () => route.fullPath,
  () => {
    resetSearchInput()
  },
)

/*
Handles what happens when user selects a suggestion in the dropdown
 */
const goToResult = async (item) => {
  if (!item) return

  clearSearchResults()
  document.activeElement?.blur()

  if (item.type === 'restaurant') {
    /*
  Currently, the route is : /restaurant/:name
  but restaurant.vue uses the param as IS
  so we pass restaurant.id to params.name
   */
    const restaurantId = item.raw?.id
    if (!restaurantId) return

    await router.push({
      name: 'Restaurant',
      params: { name: restaurantId },
    })
    return
  }

  if (item.type === 'user') {
    if (!isLoggedIn.value) return // protect against direct clicks
    const userId = item.raw?.id
    if (!userId) return
    await router.push({ name: 'UserProfile', params: { id: userId } })
  }
}

const onSearchFocus = () => {
  if (suggestions.value.length > 0) {
    isSearchOpen.value = true
  }
}

/*
blur happens before click; delay allows click on dropdown item to navigate
 */
const onSearchBlur = () => {
  setTimeout(() => {
    closeSearchDropdown()
  }, 120)
}

/*
keyboard navigation for UX
 */
const onSearchKeydown = (event) => {
  if (!isSearchOpen.value || suggestions.value.length === 0) {
    if (event.key === 'Escape') closeSearchDropdown()
    return
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (highlightedIndex.value === -1) {
      highlightedIndex.value = 0
    } else {
      highlightedIndex.value = (highlightedIndex.value + 1) % suggestions.value.length
    }
    return
  }

  if (event.key === 'ArrowUp') {
    event.preventDefault()
    highlightedIndex.value =
      (highlightedIndex.value - 1 + suggestions.value.length) % suggestions.value.length
    return
  }

  if (event.key === 'Enter') {
    event.preventDefault()
    const selected = suggestions.value[highlightedIndex.value]
    if (selected) goToResult(selected)
    return
  }

  if (event.key === 'Escape') {
    closeSearchDropdown()
  }
}

onMounted(() => {
  const { cleanup, closeAll } = initNavbar()
  cleanupNavbar = cleanup
  closeNavbar = () => closeAll(document)
})

onBeforeUnmount(() => {
  if (debounceTimer) clearTimeout(debounceTimer)
  cleanupNavbar()
})

const toggleProfileDropdown = (e) => {
  e.preventDefault()
  const dropdown = e.currentTarget.closest('.navbar-item.has-dropdown')
  if (dropdown) dropdown.classList.toggle('is-active')
}

const closeProfileDropdown = () => {
  navbarRef.value
    ?.querySelectorAll('.navbar-item.has-dropdown.is-active')
    ?.forEach((dd) => dd.classList.remove('is-active'))
}

const handleLogout = () => {
  closeProfileDropdown()
  logout()
}

clickOutsideToClose([navbarRef], () => {
  closeNavbar()
  closeSearchDropdown()
  closeProfileDropdown()
})
</script>

<template>
  <nav ref="navbarRef" class="navbar is-primary">
    <div class="navbar-brand">
      <router-link to="/" class="navbar-item">
        <img class="logo" :src="logo" alt="Logo du site" />
      </router-link>

      <a
        class="navbar-item location-trigger is-hoverable"
        title="Use my location"
        aria-label="Use my location"
        @click.prevent="handleLocationClick"
      >
        <span class="icon">
          <i class="fas fa-location-dot"></i>
        </span>
        <span class="location-trigger__label">
          {{ isLocatingUser ? 'Locating...' : userLocationLabel }}
        </span>
      </a>

      <a
        role="button"
        class="navbar-burger"
        data-target="navMenu"
        aria-label="menu"
        aria-expanded="false"
      >
        <span aria-hidden="true"></span>
        <span aria-hidden="true"></span>
        <span aria-hidden="true"></span>
        <span aria-hidden="true"></span>
      </a>
    </div>

    <div class="navbar-menu" id="navMenu">
      <div class="navbar-start is-flex-grow-1 is-justify-content-center">
        <div class="navbar-item SearchBarContainer">
          <div class="nav-search">
            <SearchBar
              v-model="navSearchQuery"
              class="navSearchBar inverted"
              :placeholder="
                isLoggedIn ? 'Search for restaurants or users' : 'Search for restaurants'
              "
              @focus="onSearchFocus"
              @blur="onSearchBlur"
              @keydown="onSearchKeydown"
            />

            <div
              v-if="isSearchOpen"
              class="search-dropdown"
              role="listbox"
              aria-label="Global search suggestions"
            >
              <div v-if="isSearching" class="search-dropdown__state">Searching...</div>

              <button
                v-for="(item, index) in suggestions"
                v-else
                :key="item.key"
                type="button"
                class="search-dropdown__item"
                :class="{ 'is-active': index === highlightedIndex }"
                @mouseenter="setHighlightedIndex(index)"
                @click="goToResult(item)"
              >
                <span class="search-dropdown__type">{{ item.type }}</span>
                <span class="search-dropdown__name">{{ item.title }}</span>
                <span class="search-dropdown__meta">{{ item.subtitle }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="navbar-end">
        <!-- Logged OUT: show Login link (same hover as other navbar items) -->
        <router-link v-if="!currentUser" :to="{ name: 'Login' }" class="navbar-item is-hoverable">
          <span class="icon">
            <i class="fas fa-sign-in-alt"></i>
          </span>
          <span>Login</span>
        </router-link>

        <!-- Logged IN: show user name + dropdown -->
        <div v-else class="navbar-item has-dropdown is-hoverable">
          <a class="navbar-link" @click.prevent="toggleProfileDropdown" aria-haspopup="true">
            <span class="user-name">{{ currentUser.name || 'User' }}</span>
            <span class="navbar-avatar" v-if="navbarAvatarUrl">
              <img :src="navbarAvatarUrl" alt="Profile" class="navbar-avatar__img" />
            </span>
            <span class="icon" v-else>
              <i class="fas fa-user-circle"></i>
            </span>
          </a>
          <div class="navbar-dropdown is-right">
            <router-link
              :to="{ name: 'UserProfile', params: { id: currentUser.id } }"
              class="navbar-item"
              @click="closeProfileDropdown"
            >
              <span class="icon"><i class="fas fa-user"></i></span>
              <span>Profile</span>
            </router-link>
            <hr class="navbar-divider" />
            <a class="navbar-item" @click.prevent="handleLogout">
              <span class="icon"><i class="fas fa-sign-out-alt"></i></span>
              <span>Logout</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  </nav>
</template>

<style scoped>
.logo {
  max-height: 2rem;
}

.navbar-avatar {
  display: inline-flex;
  margin-left: 0.5rem;
}

.navbar-avatar__img {
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  object-fit: cover;
}

.navSearchBar.inverted {
  --sb-bg: var(--bulma-primary-soft);
  --sb-border: var(--bulma-primary-soft);
  --sb-color: var(--bulma-primary);
  --sb-icon: var(--bulma-primary);
  --sb-placeholder: color-mix(in srgb, var(--bulma-primary), transparent 50%);
  width: 100%;
  display: block;
}

.nav-search {
  position: relative;
  width: 100%;
}

.search-dropdown {
  position: absolute;
  top: calc(100% + 0.35rem);
  left: 0;
  right: 0;
  z-index: 40;
  background: white;
  border: 1px solid color-mix(in srgb, var(--bulma-primary), white 70%);
  border-radius: 0.5rem;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.12);
  overflow: hidden;
}

.search-dropdown__state {
  padding: 0.75rem 0.9rem;
  font-size: 0.9rem;
  color: #6b7280;
}

.search-dropdown__item {
  width: 100%;
  border: 0;
  background: transparent;
  text-align: left;
  display: block;
  padding: 0.45rem 0.75rem;
}

.search-dropdown__item:hover,
.search-dropdown__item.is-active {
  background: color-mix(in srgb, var(--bulma-primary), transparent 85%);
}

.search-dropdown__type {
  text-transform: uppercase;
  letter-spacing: 0.05rem;
  color: #6b7280;
  display: block;
  font-size: 0.68rem;
  line-height: 1.1;
  margin-bottom: 0.15rem;
}

.search-dropdown__name {
  font-weight: 600;
  color: #111827;
  display: inline-block;
  max-width: calc(100% - 9rem);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}

.search-dropdown__meta {
  display: inline-block;
  margin-left: 1rem;
  white-space: nowrap;
  vertical-align: middle;
  font-size: 0.8rem;
  color: #6b7280;
}

.location-trigger {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  width: 11rem;
  overflow: hidden;
}

.location-trigger__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media screen and (min-width: 1200px) {
  .navbar-start {
    width: 100%;
  }

  .SearchBarContainer {
    flex: 1 1 auto;
    width: 100%;
    max-width: clamp(34rem, 48vw, 64rem);
  }

  .SearchBarContainer > .field {
    width: 100%;
  }
}

@media screen and (max-width: 1199px) {
  .SearchBarContainer {
    width: 100%;
  }

  .SearchBarContainer > .field {
    width: 100%;
  }
}
</style>
