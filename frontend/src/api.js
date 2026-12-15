const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000').replace(/\/$/, '')

export async function apiRequest(path, options = {}) {
  const token = localStorage.getItem('banking_token')
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status})`)
  }
  return data
}

export async function loginRequest(email, password) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  })
}

export async function registerRequest(name, email, password) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password })
  })
}

export async function getProfile() {
  return apiRequest('/api/auth/profile')
}

export async function getRoleDashboard(role) {
  const paths = {
    customer: '/api/auth/customer-dashboard',
    bank_staff: '/api/auth/staff-dashboard',
    admin: '/api/auth/admin-dashboard'
  }
  return apiRequest(paths[role])
}



// CUSTOMER PROFILE APIs

export async function getCustomerProfile() {
  return apiRequest('/api/customers/me')
}

export async function updateCustomerProfile(profileData) {
  return apiRequest('/api/customers/me', {
    method: 'PUT',
    body: JSON.stringify(profileData)
  })
}

// BANK ACCOUNT APIs

export async function getMyAccounts() {
  return apiRequest('/api/accounts')
}

export async function getAccountDetails(accountId) {
  return apiRequest(`/api/accounts/${accountId}`)
}

export async function createBankAccount(accountData) {
  return apiRequest('/api/accounts', {
    method: 'POST',
    body: JSON.stringify(accountData)
  })
}
