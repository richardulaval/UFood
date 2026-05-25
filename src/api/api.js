import axios from 'axios'
import { getCookie, TOKEN_COOKIE_NAME } from '@/utils/Cookies.js'
import { logout } from '@/composables/useAuth'

const api = axios.create({
  baseURL: 'https://ufoodapi.herokuapp.com',
  headers: {
    Accept: 'application/json',
  },
})

// Global Request Interceptor: Add Authorization token and handle /unsecure auto-prefixing
api.interceptors.request.use((config) => {
  const token = getCookie(TOKEN_COOKIE_NAME)
  const isValidToken = token && token !== 'undefined' && token !== 'null' && token.length > 10

  // 1. Handle URL prefixing for data endpoints (exclude auth endpoints)
  const isAuthEndpoint =
    config.url.includes('/login') ||
    config.url.includes('/signup') ||
    config.url.includes('/tokenInfo')

  if (!isAuthEndpoint) {
    const cleanPath = config.url.startsWith('/') ? config.url : `/${config.url}`
    if (isValidToken) {
      config.url = cleanPath.replace(/^\/unsecure/, '')
    } else {
      config.url = cleanPath.startsWith('/unsecure') ? cleanPath : `/unsecure${cleanPath}`
    }
  }

  // 2. Add Authorization token
  if (isValidToken) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Global Response Interceptor: Handle 401 Unauthorized
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthEndpoint =
      error.config.url.includes('/login') || error.config.url.includes('/signup')

    if (error.response?.status === 401 && !isAuthEndpoint) {
      logout('Your session has expired. Please login again.')
    }
    return Promise.reject(error)
  },
)

export const isUnauthorizedError = (error) => error?.response?.status === 401

export const isExpectedApiError = (error) =>
  isUnauthorizedError(error) || error?.code === 'ERR_CANCELED'

export const logUnexpectedError = (error, message = null) => {
  if (isExpectedApiError(error)) return

  if (message) {
    console.error(message, error)
    return
  }

  console.error(error)
}

export default api
