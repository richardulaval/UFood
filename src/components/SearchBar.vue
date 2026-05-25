<script setup>
import { computed } from 'vue'

const props = defineProps({
  modelValue: {
    type: String,
    default: '',
  },
  placeholder: {
    type: String,
    default: 'Search',
  },
})

const emit = defineEmits(['update:modelValue', 'focus', 'blur', 'keydown'])

const query = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})
</script>

<template>
  <div class="field">
    <div class="control has-icons-left">
      <input
        class="input searchBar_Input"
        type="text"
        :placeholder="placeholder"
        v-model="query"
        @focus="emit('focus', $event)"
        @blur="emit('blur', $event)"
        @keydown="emit('keydown', $event)"
      />
      <span class="icon is-left searchBar_Icon has-text-primary">
        <i class="fas fa-search"></i>
      </span>
    </div>
  </div>
</template>

<style scoped>
.searchBar_Input {
  border-color: var(--sb-border, var(--bulma-primary));
  color: var(--sb-color, var(--bulma-primary));
  background-color: var(--sb-bg, transparent);
}

.searchBar_Input::placeholder {
  color: var(--sb-placeholder, color-mix(in srgb, var(--bulma-primary), transparent 40%));
}

.searchBar_Icon {
  color: var(--sb-icon, var(--bulma-primary));
}
</style>
