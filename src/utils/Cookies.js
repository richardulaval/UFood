export const TOKEN_COOKIE_NAME = 'ufood_token'
export const USER_ID_COOKIE_NAME = 'ufood_user_id'

export const setCookie = (name, value) => {
  document.cookie = `${name}=${value}; path=/; SameSite=Lax`
}

export const getCookie = (name) => {
  const row = document.cookie.split('; ').find((row) => row.startsWith(`${name}=`))
  return row ? row.substring(name.length + 1) : undefined
}

export const deleteCookie = (name) => {
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; SameSite=Lax`
}
