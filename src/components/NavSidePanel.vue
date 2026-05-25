<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { getUserId, getUserById, getUserFavorites } from '@/api/User'
import { createFavoriteList, deleteFavoriteList, updateFavoriteList } from '@/api/Favorites'

/**
 * Props
 *
 * - isOwner:
 *    true  -> the logged-in user is viewing their own profile.
 *             List management (add/rename/delete) is enabled.
 *    false -> viewing someone else's profile; lists are read-only.
 *
 * - profileUserId:
 *    ID of the user whose profile is being viewed.
 *    If null, the component falls back to getUserId()
 *    (the logged-in user's ID).
 *
 * - viewRecent:
 *    When true, "Recently visited" is the active selection.
 *    Parent controls this; we use it for the is-active styling.
 *
 * - selectedListId:
 *    ID of the currently selected favorite list, or null.
 *    Parent controls this; we use it for the is-active styling.
 */
const props = defineProps({
  isOwner: {
    type: Boolean,
    default: false,
  },
  profileUserId: {
    type: String,
    default: null,
  },
  viewRecent: {
    type: Boolean,
    default: true,
  },
  selectedListId: {
    type: String,
    default: null,
  },
})

/**
 * Emits
 *
 * - select-list(listId: string | null):
 *      Emitted when a favorite list is selected.
 *      listId = null when no list is selected.
 *
 * - select-recent():
 *      Emitted when the "Recently visited" pseudo-list is selected.
 *
 * - update-list():
 *      Emitted when the metadata of the currently selected list changes
 *      (e.g., rename) so the parent can reload its restaurants if needed.
 */
const emit = defineEmits(['select-list', 'select-recent', 'update-list'])

/**
 * Local state
 *
 * - lists          : Favorite lists for the user whose profile we’re viewing.
 * - editedListId   : ID of the list currently being renamed.
 * - owner          : Identity info (id, name, email) of the profile user.
 * - draftText      : temporary text used when renaming a list.
 * - isNavOpen      : controls the open/closed state of the nav panel (mobile).
 * - openMenuId   : ID of the list whose context menu is open.
 *
 * Selection state (viewRecent, selectedListId) comes from parent via props.
 */
const lists = ref([])
const editedListId = ref(null)
const owner = ref(null)
const draftText = ref('')
const renameError = ref('')

const isNavOpen = ref(false)
const openMenuId = ref(null)

/**
 * Determine whose favorites we should display:
 *  - If profileUserId is provided, use that.
 *  - Otherwise, fall back to the logged-in user's ID.
 */
const effectiveUserId = () => props.profileUserId || getUserId()

/**
 * Load all favorite lists for the effective user.
 */
const loadLists = async () => {
  const userId = effectiveUserId()
  const data = await getUserFavorites(userId)
  lists.value = data.items ?? []
}

/**
 * Load identity information (id, name, email) for the effective user.
 *
 * Used mainly so `owner.email` is available when creating new lists.
 */
const loadIdentity = async () => {
  const userId = effectiveUserId()
  const user = await getUserById(userId)
  owner.value = {
    id: user.id,
    name: user.name,
    email: user.email,
  }
}

/**
 * Select the "Recently visited" pseudo-list.
 * This corresponds to the "Recently Visited" entry at the top.
 */
const selectRecent = () => {
  emit('select-recent')
}

/**
 * Select a specific favorite list by ID.
 * Also switches the view away from "Recently visited".
 */
const selectList = (listId) => {
  emit('select-list', listId)
}

/**
 * Create a new favorite list.
 *
 * Only allowed when:
 *  - props.isOwner is true, and
 *  - owner information has been loaded.
 *
 * New lists are created with:
 *  - name: "New List"
 *  - owner: owner's email
 *  - restaurants: []
 */
const addList = async () => {
  if (!props.isOwner || !owner.value) return
  const created = await createFavoriteList({
    name: 'New List',
    owner: owner.value.email,
    restaurants: [],
  })
  lists.value = [...lists.value, created]
}

/**
 * Delete an existing favorite list by its ID.
 *
 * Only allowed when props.isOwner is true.
 * If the deleted list was currently selected, we:
 *  - reset selectedListId
 *  - notify the parent with select-list(null)
 */
const deleteList = async (id) => {
  if (!props.isOwner) return
  await deleteFavoriteList(id)
  lists.value = lists.value.filter((list) => list.id !== id)
  openMenuId.value = null
  if (props.selectedListId === id) {
    emit('select-list', null)
  }
}

/**
 * Rename the given list to `draftText`.
 *
 * Only allowed when props.isOwner is true.
 * After updating:
 *  - updates the local lists array
 *  - exits rename mode
 *  - calls updateList(list) to notify the parent if appropriate.
 */
const renameList = async (list) => {
  if (!props.isOwner) return
  const newName = draftText.value.trim()
  if (!newName) {
    renameError.value = 'List name cannot be empty'
    return
  }
  renameError.value = ''
  const newData = await updateFavoriteList(list.id, {
    name: newName,
    restaurants: list.restaurants ?? [],
  })
  lists.value = lists.value.map((l) => (l.id === newData.id ? newData : l))
  exitRename()
  updateList(list)
}

/**
 * Enter rename mode for the given list.
 * Opens the inline input with the current name as draftText.
 */
const startRename = (list) => {
  if (!props.isOwner) return
  openMenuId.value = null
  editedListId.value = list.id
  draftText.value = list.name ?? ''
}

/**
 * Exit rename mode without saving.
 * Clears editedListId and draftText.
 */
const exitRename = () => {
  editedListId.value = null
  draftText.value = ''
  renameError.value = ''
}

/**
 * Notify the parent when the currently selected list changes
 * (e.g., after rename) so it can refresh its data if needed.
 */
const updateList = (list) => {
  if (list.id === props.selectedListId) {
    emit('update-list')
  }
}

/**
 * Toggle nav panel open/closed (primarily for mobile layouts).
 */
const toggleNav = () => {
  isNavOpen.value = !isNavOpen.value
}

/**
 * Toggle the context menu (ellipsis) for a specific list.
 * Only available when props.isOwner is true.
 */
const toggleContextMenu = (id) => {
  // Only owner has a context menu
  if (!props.isOwner) return
  openMenuId.value = openMenuId.value === id ? null : id
}

/**
 * Global document click handler:
 *  - closes any open context menu
 *  - exits rename mode if active
 *
 * Registered on mount, removed on unmount.
 */
const onDocClick = () => {
  openMenuId.value = null
  editedListId.value = null
  renameError.value = ''
}

onMounted(() => {
  loadIdentity()
  loadLists()
  document.addEventListener('click', onDocClick)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
})

/**
 * React to profileUserId changes (navigating between profiles).
 *
 * When profileUserId changes:
 *  - reload identity and lists for the new user
 *  - notify parent to switch to "Recently visited" (parent owns selection state)
 */
watch(
  () => props.profileUserId,
  async () => {
    await loadIdentity()
    await loadLists()
    emit('select-recent')
  },
)
</script>

<template>
  <nav class="panel nav-panel is-primary mr-4" :class="{ 'nav-panel--closed': !isNavOpen }">
    <div class="panel-heading">
      <h2>Lists</h2>
      <button
        class="button button-nav-panel is-primary is-dark is-rounded has-background-link has-text-black p-2"
        @click="toggleNav"
      >
        <span>
          <i class="fas fa-solid fa-bars"></i>
        </span>
      </button>
    </div>

    <div class="button-list-container">
      <a
        class="panel-block is-flex is-justify-content-space-between dropdown"
        :class="{ 'is-active': props.viewRecent === true }"
        @click="selectRecent"
      >
        <span class="panel-icon panel-icon-list">
          <i class="fa-solid fa-list"></i>
        </span>
        <span class="panel-block-label">Recently Visited</span>
        <span class="panel-icon">
          <i class="fa-solid fa-chevron-right"></i>
        </span>
      </a>

      <a
        v-for="list in lists"
        :key="list.id"
        class="panel-block is-flex is-justify-content-space-between dropdown"
        :class="{
          'is-active': props.selectedListId === list.id && props.viewRecent === false,
          'is-active dropdown': openMenuId === list.id && isOwner,
        }"
        @click="selectList(list.id)"
      >
        <!-- Context menu: only for owner -->
        <span
          v-if="isOwner"
          class="panel-icon dropdown-trigger"
          @click.stop="toggleContextMenu(list.id)"
        >
          <i class="fa-solid fa-ellipsis-vertical"></i>
        </span>

        <!-- List name / rename input -->
        <span v-if="editedListId !== list.id">
          {{ list.name ?? 'Untitled' }}
        </span>
        <span v-else class="is-flex is-flex-direction-column" @click.stop>
          <input
            class="input"
            :class="{ 'is-danger': renameError }"
            v-model="draftText"
            autofocus
            @keydown.enter.prevent="renameList(list)"
            @keydown.esc.prevent="exitRename"
          />
          <p v-if="renameError" class="help is-danger">{{ renameError }}</p>
        </span>

        <span class="panel-icon">
          <i class="fa-solid fa-chevron-right"></i>
        </span>

        <!-- Dropdown menu: only for owner -->
        <div v-if="isOwner && openMenuId === list.id" class="dropdown-menu" @click.stop>
          <div class="dropdown-content">
            <a class="dropdown-item" @click.stop="startRename(list)">Rename list</a>
            <a class="dropdown-item" @click.stop="deleteList(list.id)">Delete list</a>
          </div>
        </div>
      </a>
    </div>

    <!-- Add list: only visible for owner -->
    <div v-if="isOwner" class="panel-block">
      <button class="button is-primary is-outlined is-fullwidth add-list-button" @click="addList">
        Add list
      </button>
    </div>
  </nav>
</template>

<style>
.nav-panel {
  width: 33%;
  align-self: flex-start;
  border: 1px solid var(--bulma-primary);
  border-radius: 0.75rem;
  overflow: hidden;
}

.button-nav-panel {
  opacity: 0;
  display: none;
}

.nav-panel input.input {
  background-color: var(--bulma-primary-soft);
  color: var(--bulma-primary);
}

.nav-panel .panel-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.nav-panel .panel .panel-block {
  align-items: center;
}

.nav-panel .button-list-container {
  padding-bottom: 1.5rem;
}

.nav-panel .button-list-container .panel-block {
  background-color: color-mix(in srgb, var(--bulma-primary-soft));
  color: var(--bulma-primary);
  padding: 0.5em 0.75em;
  border-bottom: 1px solid var(--bulma-primary);
  cursor: pointer;
}

.nav-panel .button-list-container .panel-block:last-child {
  border-bottom: 1px solid var(--bulma-primary);
  border-radius: 0;
}

.nav-panel .button-list-container .panel-block:hover {
  background-color: var(--bulma-primary);
  color: var(--bulma-primary-soft);
}

.nav-panel .button-list-container .panel-block:hover .panel-icon {
  color: var(--bulma-primary-soft);
}

.nav-panel .button-list-container .panel-block .panel-icon {
  color: var(--bulma-primary);
}

.nav-panel .panel-block-recent .panel-icon-list {
  order: -1;
}

.nav-panel .panel-block-recent .panel-block-label {
  flex-grow: 1;
  text-align: center;
}

.nav-panel .panel-block.is-active {
  background-color: var(--bulma-primary);
  color: var(--bulma-primary-soft);
  border-left-color: var(--bulma-primary);
}

.nav-panel .panel-block.is-active .panel-icon {
  color: var(--bulma-primary-soft);
}

.nav-panel .add-list-button:hover {
  background-color: var(--bulma-link);
  border-color: var(--bulma-link);
  color: white;
}

.nav-panel .dropdown-item {
  color: var(--bulma-primary);
}

@media screen and (max-width: 768px) {
  .nav-panel {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 8;
    background-color: var(--bulma-primary-soft);
    width: 90%;
  }

  .nav-panel--closed {
    width: auto;
  }

  .nav-panel--closed .panel-heading {
    padding: 0;
    border-radius: 100%;
    background: none;
  }

  .nav-panel--closed .panel-heading h2 {
    display: none;
  }

  .nav-panel--closed .panel-block {
    display: none;
  }

  .nav-panel--closed .button-list-container {
    display: none;
  }

  .nav-panel--closed h3 {
    text-align: center;
  }

  .button-nav-panel {
    opacity: 1;
    display: block;
  }
}
</style>
