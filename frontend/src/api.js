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

async function downloadFileRequest(path, fallbackFilename) {
  const token = localStorage.getItem('banking_token')
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.message || `Download failed (${response.status})`)
  }

  const disposition = response.headers.get('content-disposition') || ''
  const match = disposition.match(/filename="?([^"]+)"?/i)
  const filename = match ? match[1] : fallbackFilename
  const blob = await response.blob()
  return { blob, filename }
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

export async function forgotPasswordRequest(email) {
  return apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email })
  })
}

export async function resetPasswordRequest(email, code, newPassword) {
  return apiRequest('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ email, code, newPassword })
  })
}

export function getGoogleAuthUrl() {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const query = origin ? `?frontendUrl=${encodeURIComponent(origin)}` : ''
  return `${API_BASE}/api/auth/google${query}`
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

export async function getAccountTransactions(accountId, params = {}) {
  const query = buildTransactionSearchParams(params)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/accounts/${accountId}/transactions${suffix}`)
}

export async function lookupAccountNumber(accountNumber) {
  const query = new URLSearchParams({ accountNumber: String(accountNumber || '').trim() })
  return apiRequest(`/api/accounts/lookup?${query.toString()}`)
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

export async function updateAccountLimits(accountId, limits) {
  return apiRequest(`/api/accounts/${accountId}/limits`, {
    method: 'PATCH',
    body: JSON.stringify(limits)
  })
}

function buildTransactionSearchParams(params = {}) {
  const query = new URLSearchParams()
  if (params.accountId) query.set('accountId', params.accountId)
  if (params.type) query.set('type', params.type)
  if (params.direction) query.set('direction', params.direction)
  if (params.search) query.set('search', params.search)
  if (params.startDate) query.set('startDate', params.startDate)
  if (params.endDate) query.set('endDate', params.endDate)
  if (params.minAmount !== undefined && params.minAmount !== '') query.set('minAmount', String(params.minAmount))
  if (params.maxAmount !== undefined && params.maxAmount !== '') query.set('maxAmount', String(params.maxAmount))
  if (params.sort) query.set('sort', params.sort)
  if (params.page) query.set('page', String(params.page))
  if (params.limit) query.set('limit', String(params.limit))
  return query
}

export async function getTransactions(params = {}) {
  const query = buildTransactionSearchParams(params)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/transactions${suffix}`)
}

export async function getTransactionReceipt(transactionId) {
  return apiRequest(`/api/transactions/${transactionId}/receipt`)
}

export async function getStatementPreview(params = {}) {
  const { accountId, ...rest } = params
  const query = buildTransactionSearchParams(rest)
  query.set('format', 'json')
  const path = accountId
    ? `/api/accounts/${accountId}/statement?${query.toString()}`
    : `/api/transactions/statement?${query.toString()}`
  return apiRequest(path)
}

export async function downloadStatementCsv(params = {}) {
  const { accountId, ...rest } = params
  const query = buildTransactionSearchParams(rest)
  query.set('format', 'csv')
  const path = accountId
    ? `/api/accounts/${accountId}/statement?${query.toString()}`
    : `/api/transactions/statement?${query.toString()}`

  return downloadFileRequest(path, `statement-${new Date().toISOString().slice(0, 10)}.csv`)
}

export async function getMonitoredTransactions(params = {}) {
  const query = new URLSearchParams()
  if (params.minAmount !== undefined && params.minAmount !== '') query.set('minAmount', String(params.minAmount))
  if (params.hours !== undefined && params.hours !== '') query.set('hours', String(params.hours))
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/transactions/monitor${suffix}`)
}

export async function getBeneficiaries(params = {}) {
  const query = new URLSearchParams()
  if (params.search) query.set('search', params.search)
  if (params.favorite) query.set('favorite', 'true')
  if (params.customerId) query.set('customerId', params.customerId)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/beneficiaries${suffix}`)
}

export async function createBeneficiary(payload) {
  return apiRequest('/api/beneficiaries', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export async function updateBeneficiary(id, payload) {
  return apiRequest(`/api/beneficiaries/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  })
}

export async function deleteBeneficiary(id) {
  return apiRequest(`/api/beneficiaries/${id}`, {
    method: 'DELETE'
  })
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

export async function getNotifications(params = {}) {
  const query = new URLSearchParams()
  if (params.unreadOnly) query.set('unreadOnly', 'true')
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/notifications${suffix}`)
}

export async function markNotificationRead(id) {
  return apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' })
}

export async function markAllNotificationsRead() {
  return apiRequest('/api/notifications/read-all', { method: 'PATCH' })
}

export async function applyForLoan(payload) {
  return apiRequest('/api/loans', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export async function getLoans(params = {}) {
  const query = new URLSearchParams()
  if (params.status) query.set('status', params.status)
  if (params.loanType) query.set('loanType', params.loanType)
  if (params.customerId) query.set('customerId', params.customerId)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/loans${suffix}`)
}

export async function reviewLoan(loanId, decision, reviewNotes = '') {
  return apiRequest(`/api/loans/${loanId}/review`, {
    method: 'PATCH',
    body: JSON.stringify({ decision, reviewNotes })
  })
}

export async function repayLoan(loanId, amount) {
  return apiRequest(`/api/loans/${loanId}/repay`, {
    method: 'POST',
    body: JSON.stringify(amount !== undefined && amount !== '' ? { amount: Number(amount) } : {})
  })
}

export async function createFixedDeposit(payload) {
  return apiRequest('/api/fixed-deposits', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export async function getFixedDeposits(params = {}) {
  const query = new URLSearchParams()
  if (params.status) query.set('status', params.status)
  if (params.customerId) query.set('customerId', params.customerId)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/fixed-deposits${suffix}`)
}

export async function closeFixedDeposit(fdId) {
  return apiRequest(`/api/fixed-deposits/${fdId}/close`, { method: 'POST' })
}

export async function getTransactionReport(params = {}) {
  const query = new URLSearchParams()
  if (params.startDate) query.set('startDate', params.startDate)
  if (params.endDate) query.set('endDate', params.endDate)
  if (params.currency) query.set('currency', params.currency)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/reports/transactions${suffix}`)
}

export async function getAccountActivityReport() {
  return apiRequest('/api/reports/accounts')
}

export async function getLoanReport() {
  return apiRequest('/api/reports/loans')
}

export async function downloadReportCsv(reportType = 'transactions') {
  const query = new URLSearchParams({ reportType })
  return downloadFileRequest(`/api/reports/export?${query.toString()}`, `${reportType}-report.csv`)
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

export async function getAdminAuditLogs(params = {}) {
  const query = new URLSearchParams()
  if (params.action) query.set('action', params.action)
  if (params.startDate) query.set('startDate', params.startDate)
  if (params.endDate) query.set('endDate', params.endDate)
  if (params.limit) query.set('limit', String(params.limit))
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/admin/audit-logs${suffix}`)
}

export async function getAdminDashboardSummary() {
  return apiRequest('/api/admin/dashboard-summary')
}
