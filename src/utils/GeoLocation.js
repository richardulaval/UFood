const mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN

export function getCurrentLocation() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Geolocation not supported'))
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lng: position.coords.longitude,
          lat: position.coords.latitude,
        })
      },
      (error) => {
        reject(error)
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      },
    )
  })
}

export async function getAddressFromCoordinates({ lng, lat }) {
  if (!mapboxToken || lng == null || lat == null) {
    return null
  }

  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?access_token=${mapboxToken}`
  const response = await fetch(url)

  if (!response.ok) {
    throw new Error('Geocoding failed')
  }

  const data = await response.json()
  const feature = data?.features?.[0]

  if (!feature) return null

  const cityContext = feature.context?.find((item) => item.id?.startsWith('place'))

  return cityContext?.text ?? feature.text ?? null
}
