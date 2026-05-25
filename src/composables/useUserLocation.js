import { computed, ref } from 'vue'
import { getCurrentLocation, getAddressFromCoordinates } from '@/utils/GeoLocation.js'

const fallbackLocation = { lng: -71.275, lat: 46.781 }
const userCoordinates = ref(null)
const userLocationLabel = ref('Click to locate')
const isLocatingUser = ref(false)

const isPermissionDeniedError = (error) => error?.code === 1

const refreshUserLocation = async ({ preserveLabelOnFailure = false } = {}) => {
  if (isLocatingUser.value) return userCoordinates.value

  isLocatingUser.value = true

  try {
    const coordinates = await getCurrentLocation()
    userCoordinates.value = coordinates

    try {
      const address = await getAddressFromCoordinates(coordinates)
      userLocationLabel.value = address ?? 'Location found'
    } catch {
      userLocationLabel.value = 'Location found'
    }

    return coordinates
  } catch (error) {
    userCoordinates.value = null

    if (!preserveLabelOnFailure) {
      userLocationLabel.value = isPermissionDeniedError(error) ? 'Location blocked' : 'Unknown'
    }

    throw error
  } finally {
    isLocatingUser.value = false
  }
}

export function useUserLocation() {
  return {
    fallbackLocation,
    userCoordinates,
    userLocationLabel,
    isLocatingUser,
    resolvedUserLocation: computed(() => userCoordinates.value ?? fallbackLocation),
    refreshUserLocation,
  }
}
