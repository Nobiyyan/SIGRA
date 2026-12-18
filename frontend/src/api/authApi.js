import { httpClient } from './httpClient.js'

export async function loginApi(email, password) {
  const { data } = await httpClient.post('/auth/login', { email, password })
  return data.data
}

export async function registerWargaApi(payload) {
  const { data } = await httpClient.post('/auth/register', payload)
  return data.data
}

export async function demoLoginApi(id_akun) {
  const { data } = await httpClient.post('/auth/demo-login', { id_akun })
  return data.data
}

export async function fetchDemoAccountsApi() {
  const { data } = await httpClient.get('/auth/accounts')
  return data.data
}

export async function fetchMeApi() {
  const { data } = await httpClient.get('/auth/me')
  return data.data
}
