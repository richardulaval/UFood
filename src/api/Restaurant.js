import api from './api.js'

export async function getRestaurants(params = {}) {
  const response = await api.get('/restaurants', { params })
  return response.data
}

export async function getRestaurantById(id) {
  const response = await api.get(`/restaurants/${id}`)
  return response.data
}
