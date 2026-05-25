import { ref } from 'vue'

const isOpen = ref(false)
const restaurantId = ref(null)
const restaurantName = ref(null)
const isReadOnly = ref(false)
const visitData = ref(null)

const visitCreatedCallbacks = []

export const useVisitModal = () => {
  const openModal = (id, name, readOnly = false, data = null) => {
    restaurantId.value = id
    restaurantName.value = name
    isReadOnly.value = readOnly
    visitData.value = data
    isOpen.value = true
  }

  const closeModal = () => {
    isOpen.value = false
  }

  const onVisitCreated = (callback) => {
    visitCreatedCallbacks.push(callback)
    return () => {
      const i = visitCreatedCallbacks.indexOf(callback)
      if (i >= 0) visitCreatedCallbacks.splice(i, 1)
    }
  }

  const notifyVisitCreated = () => {
    visitCreatedCallbacks.forEach((cb) => cb())
  }

  return {
    isOpen,
    restaurantId,
    restaurantName,
    isReadOnly,
    visitData,
    openModal,
    closeModal,
    onVisitCreated,
    notifyVisitCreated,
  }
}
