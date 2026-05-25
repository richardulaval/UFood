/**
 * Auth composable
 *
 * Centralized, reactive authentication state for the application.
 *
 * Responsibilities:
 *  - Expose a shared `currentUser` ref representing the logged-in user, or null if logged out.
 *  - Provide `login()` and `logout()` functions to update this state.
 *  - Provide `isAuthLoading` to indicate in‑progress auth operations.
 *  - Provide `authError` for global session or login feedback.
 *
 * Notes:
 *  - Persists session via cookies (`ufood_token`, `ufood_user_id`).
 *  - Automatically restores session on page load via `initAuth`.
 *  - Multiple components can call `useAuth()` and they will all see the same shared state.
 */

import { ref } from 'vue'
import { login as apiLogin, signup as apiSignup, getTokenInfo } from '@/api/Auth'
import { logUnexpectedError } from '@/api/api.js'
import {
  setCookie,
  getCookie,
  deleteCookie,
  TOKEN_COOKIE_NAME,
  USER_ID_COOKIE_NAME,
} from '@/utils/Cookies.js'

/**
 * `currentUser`:
 *  - `null` when logged out.
 *  - Object with user data when logged in.
 */
const currentUser = ref(null)

/**
 * `isAuthLoading`:
 *  - `true` while an auth-related async operation is in progress.
 */
const isAuthLoading = ref(false)

/**
 * `authError`:
 *  - `null` when no error is present.
 *  - String message when an auth error/session expiration occurs.
 */
const authError = ref(null)

/**
 * Log in the user and store the token.
 */
const login = async (email, password) => {
  try {
    isAuthLoading.value = true
    authError.value = null
    const data = await apiLogin(email, password)

    // Store token and user ID in cookies
    if (data.token) setCookie(TOKEN_COOKIE_NAME, data.token)
    if (data.id) setCookie(USER_ID_COOKIE_NAME, data.id)

    currentUser.value = data
    return { success: true }
  } catch (e) {
    logUnexpectedError(e, 'Login failed details:')
    const message =
      e.response?.data?.error || e.response?.data?.message || 'Invalid email or password'
    return { success: false, error: message }
  } finally {
    isAuthLoading.value = false
  }
}

/**
 * Sign up a new user.
 */
const signup = async (name, email, password) => {
  try {
    isAuthLoading.value = true
    authError.value = null
    const data = await apiSignup(name, email, password)

    if (data.token) {
      setCookie(TOKEN_COOKIE_NAME, data.token)
      if (data.user?.id) setCookie(USER_ID_COOKIE_NAME, data.user.id)
      currentUser.value = data.user
    }

    return { success: true }
  } catch (e) {
    logUnexpectedError(e, 'Signup failed details:')
    const message =
      e.response?.data?.error || e.response?.data?.message || 'Failed to create account.'
    return { success: false, error: message }
  } finally {
    isAuthLoading.value = false
  }
}

/**
 * Log out the current user.
 * @param {string} error - Optional error message to display (e.g. session expiration)
 */
export const logout = (error = null) => {
  deleteCookie(TOKEN_COOKIE_NAME)
  deleteCookie(USER_ID_COOKIE_NAME)
  currentUser.value = null
  if (error) {
    authError.value = error
  }
}

/**
 * Initialize auth on app bootstrap.
 */
const initAuth = async () => {
  const token = getCookie(TOKEN_COOKIE_NAME)
  if (!token) return

  try {
    isAuthLoading.value = true
    authError.value = null
    const data = await getTokenInfo()
    currentUser.value = data
  } catch (e) {
    logUnexpectedError(e, 'Session restoration failed details:')
  } finally {
    isAuthLoading.value = false
  }
}

/**
 * useAuth composable.
 *
 * Usage:
 *  - Call `const { currentUser, isAuthLoading, login, logout } = useAuth()` inside `setup()`.
 *  - Use `currentUser` (ref) to reactively show/hide UI based on auth state.
 *  - Call `login()` / `logout()` from components to change auth state.
 *
 */
export function useAuth() {
  return {
    currentUser,
    isAuthLoading,
    authError,
    login,
    signup,
    logout,
    initAuth,
  }
}
