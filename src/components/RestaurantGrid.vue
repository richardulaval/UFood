<script setup>
import { formatRating, formatPrice, formatVisitDate } from '@/utils/FormatRestaurantInfo'
import { computed } from 'vue'
import { useVisitModal } from '@/composables/useVisitModal'

const { openModal } = useVisitModal()
const visitModal = (restaurant) => openModal(restaurant.id, restaurant.name)
const openVisitReadOnly = (restaurant, visit) =>
  openModal(restaurant.id, restaurant.name, true, visit)

/**
 * Props
 *
 * @prop {Array<Object>} restaurants
 *   Array of restaurant objects to render in the grid. Each restaurant is
 *   expected to have at least:
 *     - id: string
 *     - name: string
 *     - rating: number
 *     - price_range: number
 *     - genres: string[]
 *     - pictures?: string[]
 *
 * @prop {Array<Object>} visitItems (overrides restaurants when both are passed)
 *   Array of visit objects to render in the grid. Each visit is
 *   expected to have at least:
 *     - id: string
 *     - date: string
 *     - restaurant_id: string
 *
 * @prop {number} pageNumber
 *   Zero-based index of the current page in the paginated grid.
 *
 * @prop {number} totalRestaurants
 *   Total number of restaurants available across all pages.
 *
 * @prop {number} limitPerPage
 *   Maximum number of restaurants displayed per page.
 *
 * @prop {boolean} showVisits
 *   When true, display the "visites" button (visit count) on each card.
 *
 * @prop {boolean} showVisited
 *   When true, display the visited badge in the top-right corner
 *   (checkmark / empty circle).
 *
 * @prop {Set<string>} visitedIds
 *   Set of restaurant IDs the current user has visited. Used together
 *   with showVisited to decide which icon to show.
 *
 * @prop {boolean} canBeDeleted
 *   When true, show the trash icon on each card. Clicking it emits
 *   "delete-from-list" with the restaurant ID. This is used on the
 *   user profile page to remove a restaurant from the *current* list.
 *
 * @prop {boolean} showFavorites
 *   When true, display the favorite star in the top-right corner.
 *   The parent controls whether this star is visible; RestaurantGrid
 *   is stateless with respect to favorite membership.
 *
 * @prop {Set<string>} favoriteIds
 *   Set of restaurant IDs that belong to *any* favorite list for the user.
 *   Used with showFavorites to decide whether to render:
 *     - a filled star (fas fa-star) if id ∈ favoriteIds
 *     - an outlined star (far fa-star) otherwise.
 */
const props = defineProps({
  restaurants: {
    type: Array,
    default: () => [],
  },
  visitItems: {
    type: Array,
    default: () => [],
  },
  pageNumber: Number,
  totalRestaurants: Number,
  limitPerPage: Number,
  showVisits: Boolean,
  showVisited: Boolean,
  visitedIds: Set,
  canBeDeleted: Boolean,
  showFavorites: {
    type: Boolean,
    default: false,
  },
  favoriteIds: {
    type: Set,
    default: () => new Set(),
  },
})

/**
 * Emits
 *
 * @event update-page {number}
 *   Emitted when the user changes page using the pagination buttons.
 *   The payload is the new page index (zero-based).
 *
 * @event toggle-favorite {Object}
 *   Emitted when the user clicks the favorite star on a card.
 *   Payload is the full restaurant object for that card.
 *   The parent decides how to handle this event (e.g. open the
 *   FavoriteListPicker, update stars, etc.).
 *
 * @event delete-from-list {string}
 *   Emitted when the user clicks the trash icon on a card.
 *   Payload is the restaurant ID.
 *   Typically used on the user profile page to remove the restaurant
 *   from the currently selected favorite list.
 */
const emit = defineEmits(['update-page', 'toggle-favorite', 'delete-from-list'])

/**
 * Helper to emit the page-change event when a pagination button is clicked.
 */
const updatePage = (newPage) => {
  emit('update-page', newPage)
}

/**
 * Computed total number of pages in the grid, based on the total number
 * of restaurants and the per-page limit.
 */
const totalPages = computed(() => {
  return props.totalRestaurants > 0 ? Math.ceil(props.totalRestaurants / props.limitPerPage) : 1
})

const displayItems = computed(() => {
  if (props.visitItems?.length > 0) {
    return props.visitItems.map(({ restaurant, visit }) => ({
      restaurant,
      visit,
      key: visit?.id ?? `${restaurant?.id}-${visit?.date}`,
    }))
  }
  return props.restaurants.map((restaurant) => ({
    restaurant,
    visit: null,
    key: restaurant.id ?? restaurant.name,
  }))
})
</script>

<template>
  <div class="grid-auto">
    <div class="grid-auto-item" v-for="item in displayItems" :key="item.key">
      <!-- Standard restaurant card (favorite lists): router-link to restaurant page -->
      <router-link
        v-if="!item.visit"
        :to="`/restaurant/${encodeURIComponent(item.restaurant.id)}`"
        class="card-wrapper"
      >
        <div class="card card-auto is-flex-grow-1">
          <div
            v-if="showVisited === true && visitedIds"
            class="visited-icon-badge"
            @click.stop.prevent="visitModal(item.restaurant)"
          >
            <span class="icon">
              <i
                :class="
                  visitedIds.has(item.restaurant.id) ? 'fas fa-check-circle' : 'far fa-circle'
                "
              ></i>
            </span>
          </div>

          <!-- Favorite heart:
               - only rendered when showFavorites is true
               - filled if restaurant.id is in favoriteIds
               - emits "toggle-favorite" to let the parent handle add/remove -->
          <div
            v-if="showFavorites === true"
            class="favorite-heart-badge"
            @click.stop.prevent="emit('toggle-favorite', item.restaurant)"
          >
            <i :class="favoriteIds.has(item.restaurant.id) ? 'fas fa-heart' : 'far fa-heart'"></i>
          </div>

          <!-- Trash icon:
               - only rendered when canBeDeleted is true
               - emits "delete-from-list" with the restaurant ID
               - used on the user profile page to remove an item from the
                 currently selected favorite list (no confirmation). -->
          <div
            v-if="canBeDeleted === true"
            class="visited-icon-badge"
            @click.stop.prevent="$emit('delete-from-list', item.restaurant.id)"
          >
            <button class="button is-rounded is-small">
              <span class="icon">
                <i class="fas fa-trash"></i>
              </span>
            </button>
          </div>

          <!-- Card image -->
          <img
            class="card-auto-image"
            :src="item.restaurant.pictures?.[0]"
            :alt="item.restaurant.name"
          />

          <div class="card-content">
            <p class="title is-5 has-text-primary-bold mb-2 mt-2">
              {{ item.restaurant.name }}
            </p>
            <p class="subtitle is-7 has-text-primary mb-1">
              <span class="stars">
                <i
                  v-for="(iconClass, index) in formatRating(item.restaurant.rating)"
                  :key="index"
                  :class="iconClass"
                />
              </span>
              • {{ formatPrice(item.restaurant.price_range) }}
            </p>
            <div class="tags">
              <span v-for="genre in item.restaurant.genres" :key="genre" class="tag">
                {{ genre }}
              </span>
            </div>
            <button
              v-if="showVisits === true"
              class="button is-link is-rounded is-small has-background-link has-text-black has-text-weight-bold"
            >
              <span class="mr-1">{{ item.restaurant.visits }}</span> visites
            </button>
          </div>
        </div>
      </router-link>

      <!-- Visit card (recently visited): click opens read-only visit modal -->
      <div
        v-else
        class="card-wrapper card-wrapper--visit is-flex-grow-1"
        @click="openVisitReadOnly(item.restaurant, item.visit)"
      >
        <div class="card card-auto is-flex-grow-1">
          <div
            v-if="showFavorites === true"
            class="favorite-heart-badge"
            @click.stop.prevent="emit('toggle-favorite', item.restaurant)"
          >
            <i :class="favoriteIds.has(item.restaurant.id) ? 'fas fa-heart' : 'far fa-heart'"></i>
          </div>

          <img
            class="card-auto-image"
            :src="item.restaurant.pictures?.[0]"
            :alt="item.restaurant.name"
          />
          <div class="card-content">
            <p class="title is-5 has-text-primary-bold mb-2">
              {{ item.restaurant.name }}
            </p>
            <p class="subtitle is-7 has-text-primary mb-1">
              <span class="stars">
                <i
                  v-for="(iconClass, index) in formatRating(item.restaurant.rating)"
                  :key="index"
                  :class="iconClass"
                />
              </span>
              • {{ formatPrice(item.restaurant.price_range) }}
            </p>
            <div class="tags">
              <span v-for="genre in item.restaurant.genres" :key="genre" class="tag">
                {{ genre }}
              </span>
            </div>
            <p v-if="item.visit?.date" class="has-text-primary is-size-7 mt-2 mb-0">
              Visited {{ formatVisitDate(item.visit.date) }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Empty-state message when no restaurants are available -->
  <div v-if="displayItems.length === 0" class="column has-text-centered has-text-primary">
    <p>No restaurant found</p>
  </div>

  <!-- Pagination controls -->
  <div class="buttons is-centered mt-5 grid-pagination">
    <button class="button is-small" :disabled="pageNumber <= 0" @click="updatePage(pageNumber - 1)">
      <span class="icon is-small">
        <i class="fas fa-chevron-left"></i>
      </span>
    </button>

    <span class="mx-2 is-size-7 has-text-primary"
      >Page {{ pageNumber + 1 }} / {{ totalPages }}
    </span>

    <button
      class="button is-small"
      :disabled="pageNumber + 1 >= totalPages"
      @click="updatePage(pageNumber + 1)"
    >
      <span class="icon is-small">
        <i class="fas fa-chevron-right"></i>
      </span>
    </button>
  </div>
</template>

<style>
.grid-pagination .button:not(:disabled):hover {
  background-color: var(--bulma-link);
  border-color: var(--bulma-link);
  color: white;
}

.grid-pagination .button:disabled {
  background-color: var(--bulma-primary-soft);
  border-color: var(--bulma-primary);
  color: var(--bulma-primary);
  pointer-events: none;
  cursor: default;
}

.grid-auto-item .card.card-auto {
  position: relative;
}

.visited-icon-badge {
  position: absolute;
  top: 6px;
  right: 6px;
  color: var(--bulma-primary);
}

.favorite-heart-badge {
  position: absolute;
  top: 4px;
  right: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;

  width: 30px;
  height: 30px;
  color: var(--bulma-primary);
  background-color: transparent;
  cursor: pointer;

  line-height: 2;
  font-size: 1.05rem;

  transition:
    color 0.15s ease-in-out,
    border-color 0.15s ease-in-out,
    background-color 0.15s ease-in-out,
    transform 0.1s ease-in-out;
}

/* Visit cards: favorite badge alone in top right corner */
.card-wrapper--visit .favorite-heart-badge {
  right: 6px;
}

.favorite-heart-badge:hover {
  background-color: transparent;
  color: var(--bulma-link);
  border-color: var(--bulma-link);
}

.card-auto-image {
  max-width: 30%;
  min-width: 30%;
}

.card-wrapper {
  cursor: pointer;
  display: block;
}

.card-wrapper:hover .card {
  background-color: var(--bulma-primary);
  border-color: var(--bulma-primary);
}

.card-wrapper:hover .card .card-content {
  color: var(--bulma-primary-soft);
}

.card-wrapper:hover .card .card-content .title {
  color: var(--bulma-primary-bold);
}

.card-wrapper:hover .card .card-content .subtitle,
.card-wrapper:hover .card .card-content .subtitle.has-text-primary {
  color: var(--bulma-primary-soft) !important;
}

.card-wrapper:hover .card .card-content .stars,
.card-wrapper:hover .card .card-content .stars i {
  color: var(--bulma-link) !important;
}

.card-wrapper:hover .card .card-content p.has-text-primary {
  color: var(--bulma-primary-soft) !important;
}

.card-wrapper:hover .card .card-content .tag {
  background-color: var(--bulma-primary-soft);
  color: var(--bulma-primary);
  border-color: var(--bulma-primary-soft);
}

.card-wrapper:hover .card .card-content .button {
  background-color: var(--bulma-primary-soft);
  color: var(--bulma-primary);
  border-color: var(--bulma-primary-soft);
}

/* Card hover: badges use primary-soft */
.card-wrapper:hover .visited-icon-badge,
.card-wrapper:hover .visited-icon-badge .icon,
.card-wrapper:hover .visited-icon-badge i {
  color: var(--bulma-primary-soft);
}

.card-wrapper:hover .favorite-heart-badge,
.card-wrapper:hover .favorite-heart-badge i {
  color: var(--bulma-primary-soft);
}

.card-wrapper:hover .visited-icon-badge button {
  border: 1px solid var(--bulma-primary-soft);
  color: var(--bulma-primary-soft);
  background-color: transparent;
}

/* Badge/element hover: switches to orange */
.card-wrapper:hover .visited-icon-badge:hover,
.card-wrapper:hover .visited-icon-badge:hover .icon,
.card-wrapper:hover .visited-icon-badge:hover i {
  color: var(--bulma-link);
}

.card-wrapper:hover .favorite-heart-badge:hover,
.card-wrapper:hover .favorite-heart-badge:hover i {
  color: var(--bulma-link);
}

.card-wrapper:hover .visited-icon-badge:hover button {
  border-color: var(--bulma-link);
  color: var(--bulma-link);
}
</style>
