<script setup>
import { watch, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import Navigation from './components/Navigation.vue'
import Footer from './components/Footer.vue'
import VisitModal from './components/VisitModal.vue'

const router = useRouter()
const route = useRoute()
const { currentUser, initAuth, authError } = useAuth()

initAuth()

/**
 * Clear auth error when navigating to a new page
 */
watch(
  () => route.path,
  () => {
    if (authError.value) {
      authError.value = null
    }
  },
)

/**
 * isLoggedIn:
 * ...
 */
const isLoggedIn = computed(() => !!currentUser.value)

/**
 * Redirect logic on logout:
 *
 * When isLoggedIn changes from true -> false:
 *  - If the current route is a user profile (e.g. 'UserProfile' or 'User'),
 *    redirect to home ('/').
 *
 * This covers:
 *  - Logged-in, viewing *own* profile -> log out -> go to Home.
 *  - Logged-in, viewing *another* user's profile -> log out -> go to Home.
 */
watch(
  isLoggedIn,
  (loggedIn, wasLoggedIn) => {
    if (wasLoggedIn && !loggedIn) {
      const name = route.name

      if (name !== 'Login' && name !== 'Signup') {
        router.push({ name: 'Login' })
      }
    }
  },
  { immediate: false },
)
</script>

<template>
  <div id="app">
    <section class="hero is-fullheight">
      <div class="hero-head">
        <Navigation></Navigation>
      </div>

      <div class="hero-body is-align-items-flex-start is-justify-content-flex-start">
        <div class="container">
          <!-- Global Auth Error Notification -->
          <div v-if="authError" class="notification is-danger is-light">
            <button class="delete" @click="authError = null"></button>
            <p class="has-text-centered">{{ authError }}</p>
          </div>

          <router-view></router-view>
        </div>
      </div>

      <div class="hero-foot">
        <Footer></Footer>
      </div>

      <VisitModal />
    </section>
  </div>
</template>

<style></style>
