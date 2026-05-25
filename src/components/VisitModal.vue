<script setup>
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useVisitModal } from '@/composables/useVisitModal'
import { createVisit } from '@/api/Visits'
import { getUserId } from '@/api/User'
import { isUnauthorizedError, logUnexpectedError } from '@/api/api.js'

const router = useRouter()
const {
  isOpen,
  restaurantId,
  restaurantName,
  isReadOnly,
  visitData,
  closeModal,
  notifyVisitCreated,
} = useVisitModal()

const today = new Date().toISOString().split('T')[0]
const threeMonthsAgo = new Date()
threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3)
const minDate = threeMonthsAgo.toISOString().split('T')[0]

const date = ref('')
const rating = ref(0)
const comment = ref('')
const errors = ref({})
const isSubmitting = ref(false)

watch(isOpen, (val) => {
  if (!val) return
  errors.value = {}
  if (isReadOnly.value && visitData.value) {
    const d = visitData.value.date ? new Date(visitData.value.date) : null
    date.value = d ? d.toISOString().split('T')[0] : ''
    rating.value = visitData.value.rating ?? 0
    comment.value = visitData.value.comment ?? ''
  } else {
    date.value = ''
    rating.value = 0
    comment.value = ''
  }
})

const setRating = (value) => {
  if (!isReadOnly.value) rating.value = value
}

const validate = () => {
  errors.value = {}
  if (!date.value) errors.value.date = 'Date is required'
  else if (date.value > today) errors.value.date = 'Date cannot be in the future'
  else if (date.value < minDate) errors.value.date = 'Date cannot be more than 3 months ago'
  if (!rating.value || rating.value < 1 || rating.value > 5)
    errors.value.rating = 'Please select a rating between 1 and 5'
  return Object.keys(errors.value).length === 0
}

const submit = async () => {
  if (!validate()) return
  isSubmitting.value = true
  try {
    const userId = getUserId()
    await createVisit(userId, restaurantId.value, {
      date: new Date(date.value).getTime(),
      rating: rating.value,
      comment: comment.value,
    })
    notifyVisitCreated()
    closeModal()
  } catch (error) {
    logUnexpectedError(error)
    errors.value.submit = isUnauthorizedError(error)
      ? 'Your session has expired. Please login again.'
      : 'Failed to submit visit. Please try again.'
  } finally {
    isSubmitting.value = false
  }
}

const goToRestaurant = () => {
  closeModal()
  router.push(`/restaurant/${encodeURIComponent(restaurantId.value)}`)
}
</script>

<template>
  <div class="modal" :class="{ 'is-active': isOpen }">
    <div class="modal-background" @click="closeModal"></div>
    <div class="modal-card">
      <header class="modal-card-head">
        <p class="modal-card-title">
          {{ isReadOnly ? 'Visit details' : 'Log a visit' }}
          <span v-if="restaurantName" class="has-text-weight-normal is-size-6">
            — {{ restaurantName }}
          </span>
        </p>
        <button class="delete" @click="closeModal"></button>
      </header>

      <section class="modal-card-body">
        <div class="field">
          <label class="label">Date</label>
          <div class="control">
            <input
              class="input"
              :class="{ 'is-danger': errors.date }"
              type="date"
              v-model="date"
              :disabled="isReadOnly"
              :max="today"
              :min="minDate"
            />
          </div>
          <p v-if="errors.date" class="help is-danger">{{ errors.date }}</p>
        </div>

        <div class="field">
          <label class="label">Rating</label>
          <div class="control">
            <span class="stars">
              <i
                v-for="star in 5"
                :key="star"
                :class="star <= rating ? 'fas fa-star' : 'far fa-star'"
                :style="{
                  cursor: isReadOnly ? 'default' : 'pointer',
                  color: 'var(--bulma-warning)',
                }"
                @click="setRating(star)"
              ></i>
            </span>
          </div>
          <p v-if="errors.rating" class="help is-danger">{{ errors.rating }}</p>
        </div>

        <div class="field">
          <label class="label">Comment</label>
          <div class="control">
            <textarea
              class="textarea"
              v-model="comment"
              placeholder="Share your experience..."
              :disabled="isReadOnly"
            ></textarea>
          </div>
        </div>

        <p v-if="errors.submit" class="help is-danger">{{ errors.submit }}</p>
      </section>

      <footer class="modal-card-foot is-justify-content-flex-end">
        <div class="buttons">
          <button v-if="isReadOnly" class="button is-primary is-outlined" @click="goToRestaurant">
            View restaurant
          </button>
          <button
            v-if="!isReadOnly"
            class="button is-primary is-outlined"
            :class="{ 'is-loading': isSubmitting }"
            @click="submit"
          >
            Submit
          </button>
          <button class="button is-primary is-outlined" @click="closeModal">Close</button>
        </div>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.modal-card-title {
  color: var(--bulma-primary-soft);
}

.modal-card-head {
  background-color: var(--bulma-primary);
  color: var(--bulma-primary-soft);
  border-color: var(--bulma-primary);
}

.modal-card-head .delete {
  background-color: transparent;
  cursor: pointer;
}

.modal-card-head .delete:hover {
  background-color: var(--bulma-link);
}

.modal-card-head .delete::before,
.modal-card-head .delete::after {
  background-color: var(--bulma-primary-soft);
}

.modal-card-body,
.modal-card-foot {
  background-color: var(--bulma-primary-soft);
}

.modal-card-body .textarea::placeholder {
  color: var(--bulma-primary);
}

.modal-card-body .input:disabled,
.modal-card-body .textarea:disabled {
  color: var(--bulma-primary);
  background-color: var(--bulma-primary-soft);
  border-color: var(--bulma-primary);
  opacity: 1;
}

.modal-card-body .textarea:disabled::placeholder {
  color: color-mix(var(--bulma-primary));
}

.modal-card-body .textarea.textarea.is-outlined:disabled {
  color: color-mix(var(--bulma-primary-soft));
}

.modal-card-foot .button:hover {
  color: var(--bulma-primary-soft);
  border-color: var(--bulma-link);
  background-color: var(--bulma-link);
}
</style>
