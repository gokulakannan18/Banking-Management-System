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

export async function changePasswordRequest(currentPassword, newPassword) {
  return apiRequest('/api/auth/change-password', {
    method: 'PATCH',
    body: JSON.stringify({ currentPassword, newPassword })
  })
}

export async function getRoleDashboard(role) {
  const paths = {
    customer: '/api/auth/customer-dashboard',
    bank_staff: '/api/auth/staff-dashboard',
    admin: '/api/auth/admin-dashboard'
  }
  return apiRequest(paths[role])
}

export async function getCustomerProfile() {
  return apiRequest('/api/customers/me')
}

export async function updateCustomerProfile(profileData) {
  return apiRequest('/api/customers/me', {
    method: 'PUT',
    body: JSON.stringify(profileData)
  })
}

export async function getAllCustomers(params = {}) {
  const query = new URLSearchParams()
  if (params.search) query.set('search', params.search)
  if (params.kycStatus) query.set('kycStatus', params.kycStatus)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/customers${suffix}`)
}

export async function getCustomerDetails(customerId) {
  return apiRequest(`/api/customers/${customerId}`)
}

export async function updateCustomerKyc(customerId, kycStatus, kycNotes = '') {
  return apiRequest(`/api/customers/${customerId}/kyc`, {
    method: 'PATCH',
    body: JSON.stringify({ kycStatus, kycNotes })
  })
}

export async function getMyAccounts(params = {}) {
  const query = new URLSearchParams()
  if (params.status) query.set('status', params.status)
  if (params.accountType) query.set('accountType', params.accountType)
  if (params.customerId) query.set('customerId', params.customerId)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/accounts${suffix}`)
}

export async function getAccountDetails(accountId) {
  return apiRequest(`/api/accounts/${accountId}`)
}

export async function getAccountBalance(accountId) {
  return apiRequest(`/api/accounts/${accountId}/balance`)
}

export async function getAccountTransactions(accountId) {
  return apiRequest(`/api/accounts/${accountId}/transactions`)
}

export async function createBankAccount(accountData) {
  return apiRequest('/api/accounts', {
    method: 'POST',
    body: JSON.stringify(accountData)
  })
}

export async function updateAccountStatus(accountId, status) {
  return apiRequest(`/api/accounts/${accountId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  })
}

export async function getTransactions(params = {}) {
  const query = new URLSearchParams()
  if (params.accountId) query.set('accountId', params.accountId)
  if (params.type) query.set('type', params.type)
  if (params.direction) query.set('direction', params.direction)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/transactions${suffix}`)
}

export async function depositToAccount(payload) {
  return apiRequest('/api/transactions/deposit', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export async function withdrawFromAccount(payload) {
  return apiRequest('/api/transactions/withdraw', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export async function transferFunds(payload) {
  return apiRequest('/api/transactions/transfer', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export async function createAdminUser(userData) {
  return apiRequest('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(userData)
  })
}

export async function getAdminUsers(params = {}) {
  const query = new URLSearchParams()
  if (params.role) query.set('role', params.role)
  if (params.isActive !== undefined && params.isActive !== '') query.set('isActive', String(params.isActive))
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/admin/users${suffix}`)
}

export async function updateAdminUserRole(userId, role) {
  return apiRequest(`/api/admin/users/${userId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role })
  })
}

export async function updateAdminUserStatus(userId, isActive) {
  return apiRequest(`/api/admin/users/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive })
  })
}

export async function getAdminAuditLogs() {
  return apiRequest('/api/admin/audit-logs')
}
