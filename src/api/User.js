import api from './api.js'
import { getCookie, USER_ID_COOKIE_NAME } from '@/utils/Cookies.js'
import { isUnauthorizedError } from './api.js'

export const getUserId = () => {
  return getCookie(USER_ID_COOKIE_NAME)
}

export async function getUserById(userId) {
  const response = await api.get(`/users/${userId}`)
  return response.data
}

export async function getUsers() {
  const response = await api.get('/users')
  return response.data
}

/*
Used for the search of users in the nav search bar
 */
export async function searchUsers(params = {}) {
  const response = await api.get('/users', { params })
  return response.data
}

export async function getUserFavorites(userId) {
  const response = await api.get(`/users/${userId}/favorites`)
  return response.data
}

export async function followUser(body) {
  const response = await api.post(`/follow/`, body)
  return response.data
}

export async function unfollowUser(userId) {
  const response = await api.delete(`/follow/${userId}`)
  return response.data
}

export async function isFollowingUser(userId) {
  try {
    const response = await api.get(`/follow/${userId}`)
    return response.data
  } catch (error) {
    if (error?.response?.status === 404) {
      return false
    }

    if (isUnauthorizedError(error)) {
      return false
    }

    throw error
  }
}
