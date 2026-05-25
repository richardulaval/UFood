import api from './api.js'

export async function login(email, password) {
  const response = await api.post('/login', { email, password })
  return response.data
}

export async function signup(name, email, password) {
  const response = await api.post('/signup', { name, email, password })
  return response.data
}

export async function getTokenInfo() {
  const response = await api.get('/tokenInfo')
  return response.data
}
