import api from './api.js'

export async function getFavoriteListById(listId) {
  const response = await api.get(`/favorites/${listId}`)
  return response.data
}

export async function createFavoriteList(body) {
  const res = await api.post('/favorites', body)
  return res.data
}

export async function deleteFavoriteList(listId) {
  const response = await api.delete(`/favorites/${listId}`)
  return response.data
}

export async function updateFavoriteList(listId, body) {
  const res = await api.put(`/favorites/${listId}`, body)
  return res.data
}
