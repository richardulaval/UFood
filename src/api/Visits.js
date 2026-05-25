import api from './api.js'

export async function getRestaurantVisits(userId, params = {}) {
  const response = await api.get(`/users/${userId}/restaurants/visits`, { params })
  return response.data
}

export async function createVisit(userId, restaurantId, body) {
  const response = await api.post(`/users/${userId}/restaurants/visits`, {
    ...body,
    restaurant_id: restaurantId,
  })
  return response.data
}
