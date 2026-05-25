<script setup>
import { computed } from 'vue'

const props = defineProps({
  canEdit: Boolean,
  users: Object,
  pageNumber: Number,
  totalUsers: Number,
})

const emits = defineEmits(['remove-user-from-following', 'update-page'])

const deleteUser = async (id) => {
  emits('remove-user-from-following', id)
}

const updatePage = (newPage) => {
  emits('update-page', newPage)
}

const totalPages = computed(() => {
  return Object.keys(props.users).length > 0 ? Math.ceil(props.totalUsers / 10) : 1
})
</script>

<template>
  <article class="card" v-for="user in users" :key="user.key">
    <router-link :to="`${encodeURIComponent(user.id)}`">
      <div class="card-content is-align-items-center p-4">
        <article class="media is-align-items-center is-flex is-justify-content-space-between">
          <figure class="image avatar-container mr-2">
            <img class="avatar" :src="user.avatarUrl" alt="User Avatar" />
          </figure>
          <p class="user-card-name">{{ user.name || 'Unknown user' }}</p>
          <button
            v-if="props.canEdit"
            class="button is-primary is-outlined is-rounded is-small button-delete"
            @click.prevent.stop="deleteUser(user.id)"
          >
            <span class="icon">
              <i class="fas fa-solid fa-user-minus"></i>
            </span>
          </button>
        </article>
      </div>
    </router-link>
  </article>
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

<style scoped>
.user-card-name {
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
