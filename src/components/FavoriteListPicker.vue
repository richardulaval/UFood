<script setup>
import { ref, watch, onMounted } from 'vue'
import { getUserId, getUserById, getUserFavorites } from '@/api/User'
import { createFavoriteList, updateFavoriteList } from '@/api/Favorites'

/**
 * Props
 *
 * @prop {boolean} open
 *   Controls the visibility of the modal.
 *   This is used with v-model:open from the parent:
 *   <FavoriteListPicker v-model:open="isOpen" ... />
 *
 * @prop {string} restaurantId
 *   The ID of the restaurant being edited. Used to determine whether
 *   each list should be checked and to add/remove it from lists.
 *
 * @prop {string} restaurantName
 *   Display name of the restaurant, shown in the modal title only.
 */
const props = defineProps({
  open: {
    type: Boolean,
    default: false,
  },
  restaurantId: {
    type: String,
    required: true,
  },
  restaurantName: {
    type: String,
    default: '',
  },
})

/**
 * Emits
 *
 * @event update:open
 *   Emitted when the modal wants to change its open state (close itself).
 *   Used to support v-model:open in the parent.
 *
 * @event updated
 *   Emitted after all updateFavoriteList calls complete successfully.
 *   Parents use this to refresh any local favorites state
 *   (e.g. favoriteIds on Home/User pages).
 */
const emit = defineEmits(['update:open', 'updated'])

/**
 * allFavoriteLists
 *   Raw list objects returned by GET /unsecure/users/{userId}/favorites.
 *
 * favoriteModalLists
 *   UI model derived from allFavoriteLists for the modal:
 *   [
 *     {
 *       id: string,
 *       name: string,
 *       checked: boolean // true if restaurant is in this list
 *     },
 *     ...
 *   ]
 *
 * The modal only binds to favoriteModalLists (via v-model on "checked").
 * allFavoriteLists is used when persisting changes back to the API.
 */
const allFavoriteLists = ref([])
const favoriteModalLists = ref([])
const ownerEmail = ref('')
const newListName = ref('')
const formError = ref('')

/**
 * Load all favorite lists for the current user from the API.
 * This does not modify any data; it is purely a fetch.
 */
const loadFavoriteLists = async () => {
  const userId = getUserId()
  if (!userId) {
    allFavoriteLists.value = []
    return
  }
  const data = await getUserFavorites(userId)
  allFavoriteLists.value = data.items ?? []
}

/**
 * Load the logged-in user's email, required by createFavoriteList.
 */
const loadOwnerEmail = async () => {
  const userId = getUserId()
  if (!userId) {
    ownerEmail.value = ''
    return
  }
  const user = await getUserById(userId)
  ownerEmail.value = user.email ?? ''
}

/**
 * Build the modal UI state (favoriteModalLists) from allFavoriteLists
 * for the current props.restaurantId.
 *
 * For each list:
 *  - name is a human-friendly list name, defaulting to "Untitled".
 *  - checked is true if the restaurant already belongs to that list.
 */
const buildModalState = () => {
  favoriteModalLists.value = allFavoriteLists.value.map((list) => ({
    id: list.id,
    name: list.name ?? 'Untitled',
    checked: (list.restaurants ?? []).some((r) => r.id === props.restaurantId),
  }))
}

/**
 * On mount:
 *  - Load all favorite lists once.
 *  - If the modal is initially open, build the modal state.
 */
onMounted(async () => {
  if (!props.open) return

  await loadOwnerEmail()
  await loadFavoriteLists()
  buildModalState()
})

/**
 * Watch the `open` prop to know when the modal becomes visible.
 *
 * When it opens:
 *  - Reload all lists (in case they changed since last open).
 *  - Rebuild favoriteModalLists so checkboxes reflect the latest
 *    membership for the current restaurant.
 */
watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      formError.value = ''
      newListName.value = ''
      await loadOwnerEmail()
      await loadFavoriteLists()
      buildModalState()
    }
  },
)

/**
 * Close the modal.
 */
const close = () => {
  formError.value = ''
  newListName.value = ''
  emit('update:open', false)
}

/**
 * Create a new list and ensure the current restaurant is saved into it.
 *
 * Some backend flows may create the list but ignore the initial
 * `restaurants` payload, so we follow up with an update when needed.
 */
const createListWithRestaurant = async (listName, restId) => {
  if (!ownerEmail.value) {
    await loadOwnerEmail()
  }

  const created = await createFavoriteList({
    name: listName,
    owner: ownerEmail.value,
    restaurants: [{ id: restId }],
  })

  const createdRestaurants = created.restaurants ?? []
  const alreadyInCreatedList = createdRestaurants.some((restaurant) => restaurant.id === restId)

  if (!alreadyInCreatedList) {
    await updateFavoriteList(created.id, {
      name: created.name ?? listName,
      owner: created.owner ?? ownerEmail.value,
      restaurants: [...createdRestaurants, { id: restId }],
    })
  }
}

/**
 * Persist changes made in the modal to the backend.
 *
 * For each list in favoriteModalLists:
 *  - If `checked` is true and the restaurant isn't in that list yet,
 *    we ADD it to that list's `restaurants` array and PUT the list.
 *  - If `checked` is false and the restaurant is in that list,
 *    we REMOVE it from that list's `restaurants` array and PUT the list.
 *  - If `newListName` is provided, we CREATE a brand-new list that already
 *    contains the current restaurant.
 *
 * After all updates:
 *  - Emit `updated` so parents can refresh any local favorites state.
 *  - Close the modal.
 */
const save = async () => {
  const restId = props.restaurantId
  const trimmedName = newListName.value.trim()

  // Empty-state flow: create the first list from this modal and add the restaurant to it.
  if (allFavoriteLists.value.length === 0) {
    if (!trimmedName) {
      formError.value = 'List name cannot be empty'
      return
    }

    await createListWithRestaurant(trimmedName, restId)

    emit('updated')
    close()
    return
  }

  for (const entry of favoriteModalLists.value) {
    const list = allFavoriteLists.value.find((l) => l.id === entry.id)
    if (!list) continue

    const current = list.restaurants ?? []
    const alreadyIn = current.some((r) => r.id === restId)

    // Add to list if newly checked and not already present.
    if (entry.checked && !alreadyIn) {
      const updated = [...current, { id: restId }]
      await updateFavoriteList(list.id, {
        name: list.name,
        owner: list.owner,
        restaurants: updated,
      })
    }

    // Remove from list if unchecked and currently present.
    if (!entry.checked && alreadyIn) {
      const updated = current.filter((r) => r.id !== restId)
      await updateFavoriteList(list.id, {
        name: list.name,
        owner: list.owner,
        restaurants: updated,
      })
    }
  }

  if (trimmedName) {
    await createListWithRestaurant(trimmedName, restId)
  }

  emit('updated')
  close()
}
</script>

<template>
  <!--
    Bulma modal container.
    The "is-active" class toggles visibility based on the `open` prop.
  -->
  <div class="modal favorite-list-picker-modal" :class="{ 'is-active': open }">
    <div class="modal-background" @click="close"></div>
    <div class="modal-card favorite-list-picker-card">
      <header class="modal-card-head">
        <p class="modal-card-title">Add "{{ restaurantName }}" to your lists</p>
        <button class="delete" aria-label="close" @click="close"></button>
      </header>
      <section class="modal-card-body">
        <!-- Empty state when user has no favorite lists yet -->
        <div v-if="allFavoriteLists.length === 0">
          <p>You don't have any lists yet.</p>
          <div class="field mt-4">
            <label class="label" for="favorite-list-name">Create your first list</label>
            <div class="control">
              <input
                id="favorite-list-name"
                v-model="newListName"
                class="input"
                :class="{ 'is-danger': formError }"
                type="text"
                placeholder="List name"
                maxlength="60"
                @keydown.enter.prevent="save"
              />
            </div>
            <p v-if="formError" class="help is-danger">{{ formError }}</p>
          </div>
        </div>

        <!-- Checkbox list of all favorite lists for this user -->
        <div v-else>
          <div v-for="entry in favoriteModalLists" :key="entry.id" class="field">
            <label class="checkbox custom-checkbox">
              <!--
                Each checkbox is bound to entry.checked.
                The save() function later inspects checked values and
                updates the corresponding lists.
              -->
              <input type="checkbox" v-model="entry.checked" />
              {{ entry.name }}
            </label>
          </div>

          <div class="field mt-5">
            <label class="label" for="favorite-list-name">Create a new list</label>
            <div class="control">
              <input
                id="favorite-list-name"
                v-model="newListName"
                class="input"
                type="text"
                placeholder="New list name"
                maxlength="60"
                @keydown.enter.prevent="save"
              />
            </div>
            <p class="help new-list-help">
              If you enter a name here, Save will create that list and add this restaurant to it.
            </p>
          </div>
        </div>
      </section>
      <footer class="modal-card-foot is-justify-content-flex-end">
        <div class="buttons">
          <button class="button is-primary is-outlined" @click="save">Save</button>
          <button class="button is-primary is-outlined" @click="close">Cancel</button>
        </div>
      </footer>
    </div>
  </div>
</template>

<style>
/* Unscoped: override Bulma modal sizing so it fits content */
.favorite-list-picker-modal .favorite-list-picker-card {
  width: min(28rem, 90vw);
  max-height: fit-content;
}

.favorite-list-picker-modal .modal-card-body {
  flex: 0 0 auto !important;
}
</style>

<style scoped>
.modal-card {
  color: var(--bulma-primary-bold);
  font-weight: 600;
}

.modal-card-head {
  background-color: var(--bulma-primary);
  color: var(--bulma-primary-soft);
  border-color: var(--bulma-primary);
  align-items: baseline;
  padding: 1rem;
}

.modal-card-head .delete {
  background-color: transparent;
  cursor: pointer;
}

.modal-card-head .delete::before,
.modal-card-head .delete::after {
  background-color: var(--bulma-primary-soft);
}

.modal-card-body,
.modal-card-foot {
  background-color: var(--bulma-primary-soft);
}

.modal-card-title {
  flex-shrink: 1;
  font-size: 1.2rem;
  margin-right: 0.5rem;
  color: var(--bulma-primary-soft);
}

.delete:hover {
  background-color: var(--bulma-link);
}

.checkbox.custom-checkbox {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.checkbox.custom-checkbox input[type='checkbox'] {
  margin-right: 0;
}

input[type='checkbox'] {
  appearance: none;
  width: 20px;
  height: 20px;
  border: 2px solid var(--bulma-primary-bold);
  border-radius: 4px;
  background-color: var(--bulma-primary-bold);
  cursor: pointer;
  transition: all 0.2s ease;
  display: inline-block;
  vertical-align: middle;
  position: relative;
}

input[type='checkbox']:hover {
  border: 2px solid var(--bulma-primary-link);
  background-color: var(--bulma-primary);
}

input[type='checkbox']:checked {
  background-color: var(--bulma-link);
  border-color: var(--bulma-link);
}

input[type='checkbox']:checked::before {
  content: '✓';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -55%);
  color: var(--bulma-primary-bold);
  font-size: 1rem;
  font-weight: bold;
  line-height: 1;
  pointer-events: none;
}

.button {
  color: var(--bulma-primary);
  font-weight: 600;
  border-color: var(--bulma-primary);
}

.button:hover {
  color: var(--bulma-primary-soft);
  font-weight: 600;
  border-color: var(--bulma-link);
  background-color: var(--bulma-link);
}

.modal-card-body p,
.modal-card-body .checkbox,
.modal-card-body .label {
  color: var(--bulma-primary);
}

.input {
  background-color: white;
  border-color: var(--bulma-primary);
  color: var(--bulma-primary);
}

.input:focus {
  border-color: var(--bulma-link);
  box-shadow: 0 0 0 0.125em color-mix(in srgb, var(--bulma-link) 25%, transparent);
}

.new-list-help {
  color: var(--bulma-primary);
}

@media screen and (max-width: 768px) {
  .modal-card {
    width: 60%;
  }
}

@media screen and (max-width: 768px) {
  .modal-card {
    width: 60%;
  }
}
</style>
