<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'

const router = useRouter()
const { login, signup, isAuthLoading } = useAuth()

const isLoginMode = ref(true)
const errorMessage = ref('')
const errors = ref({})

const form = ref({
  name: '',
  email: '',
  password: '',
})

const isFormValid = computed(() => {
  if (isLoginMode.value) {
    return form.value.email.trim() && form.value.password.trim()
  } else {
    return form.value.name.trim() && form.value.email.trim() && form.value.password.trim()
  }
})

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const validate = () => {
  errors.value = {}
  if (!emailRegex.test(form.value.email)) {
    errors.value.email = 'Please enter a valid email address'
  }
  if (form.value.password.length < 8) {
    errors.value.password = 'Password must be at least 8 characters'
  }
  return Object.keys(errors.value).length === 0
}

const handleSubmit = async () => {
  errorMessage.value = ''
  if (!validate()) return

  if (isLoginMode.value) {
    const result = await login(form.value.email, form.value.password)
    if (result.success) {
      router.push({ name: 'Home' })
    } else {
      errorMessage.value = result.error
    }
  } else {
    const result = await signup(form.value.name, form.value.email, form.value.password)
    if (result.success) {
      isLoginMode.value = true
      errorMessage.value = 'Account created successfully! Please log in.'
      form.value.password = ''
    } else {
      errorMessage.value = result.error
    }
  }
}

const toggleMode = () => {
  isLoginMode.value = !isLoginMode.value
  errorMessage.value = ''
  errors.value = {}
}
</script>

<template>
  <div class="section">
    <div class="container">
      <div class="columns is-centered">
        <div class="column is-5-desktop is-7-tablet">
          <h1 class="title has-text-centered">
            {{ isLoginMode ? 'Welcome' : 'Create Account' }}
          </h1>

          <form @submit.prevent="handleSubmit">
            <!-- Name (Signup only) -->
            <div v-if="!isLoginMode" class="field">
              <label class="label has-text-primary">Full Name</label>
              <div class="control has-icons-left">
                <input
                  v-model="form.name"
                  class="input"
                  :class="{ 'is-danger': errors.name }"
                  type="text"
                  placeholder="John Doe"
                />
                <span class="icon is-small is-left has-text-primary">
                  <i class="fas fa-user"></i>
                </span>
              </div>
              <p v-if="errors.name" class="help is-danger">{{ errors.name }}</p>
            </div>

            <!-- Email -->
            <div class="field">
              <label class="label has-text-primary">Email Address</label>
              <div class="control has-icons-left">
                <input
                  v-model="form.email"
                  class="input"
                  :class="{ 'is-danger': errors.email }"
                  type="text"
                  placeholder="john.doe@gmail.com"
                />
                <span class="icon is-small is-left has-text-primary">
                  <i class="fas fa-envelope"></i>
                </span>
              </div>
              <p v-if="errors.email" class="help is-danger">{{ errors.email }}</p>
            </div>

            <!-- Password -->
            <div class="field">
              <label class="label has-text-primary">Password</label>
              <div class="control has-icons-left">
                <input
                  v-model="form.password"
                  class="input"
                  :class="{ 'is-danger': errors.password }"
                  type="password"
                  placeholder="Your password"
                />
                <span class="icon is-small is-left has-text-primary">
                  <i class="fas fa-lock"></i>
                </span>
              </div>
              <p v-if="errors.password" class="help is-danger">{{ errors.password }}</p>
            </div>

            <!-- Error Message -->
            <div
              v-if="errorMessage"
              class="notification is-danger has-text-centered is-light py-2 mt-4"
            >
              <p class="is-size-7">{{ errorMessage }}</p>
            </div>

            <!-- Submit Button -->
            <div class="field mt-5">
              <div class="control">
                <button
                  class="button is-fullwidth auth-submit-btn"
                  :class="{ 'is-loading': isAuthLoading }"
                  :disabled="!isFormValid || isAuthLoading"
                  type="submit"
                >
                  {{ isLoginMode ? 'Login' : 'Sign Up' }}
                </button>
              </div>
            </div>
          </form>

          <div class="has-text-centered mt-4">
            <p class="is-size-7">
              {{ isLoginMode ? "Don't have an account?" : 'Already have an account?' }}
              <a class="has-text-link has-text-weight-bold" @click="toggleMode">
                {{ isLoginMode ? 'Create one here' : 'Login instead' }}
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-submit-btn:hover:not(:disabled) {
  background-color: var(--bulma-link);
  border-color: var(--bulma-link);
  color: white;
}

.auth-submit-btn:disabled {
  background-color: var(--bulma-primary-soft);
  border-color: var(--bulma-primary);
  color: var(--bulma-primary);
  pointer-events: none;
  cursor: default;
}
</style>
