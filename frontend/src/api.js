const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000').replace(/\/$/, '')

function getToken() {
  return localStorage.getItem('banking_token')
}

export async function apiRequest(path, options = {}) {
  const token = getToken()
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

async function downloadFile(path, fallbackFilename) {
  const token = getToken()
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

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/* ==================== AUTH ==================== */
export function loginRequest(email, password) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  })
}

export function registerRequest(name, email, password) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password })
  })
}

export function getProfile() {
  return apiRequest('/api/auth/profile')
}

export function changePasswordRequest(currentPassword, newPassword) {
  return apiRequest('/api/auth/change-password', {
    method: 'PATCH',
    body: JSON.stringify({ currentPassword, newPassword })
  })
}

export function forgotPasswordRequest(email) {
  return apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email })
  })
}

export function resetPasswordRequest(email, code, newPassword) {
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

/* ==================== CUSTOMERS ==================== */
export function getCustomerProfile() {
  return apiRequest('/api/customers/me')
}

export function updateCustomerProfile(profileData) {
  return apiRequest('/api/customers/me', {
    method: 'PUT',
    body: JSON.stringify(profileData)
  })
}

export function getAllCustomers(params = {}) {
  const query = new URLSearchParams()
  if (params.search) query.set('search', params.search)
  if (params.kycStatus) query.set('kycStatus', params.kycStatus)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/customers${suffix}`)
}

export function getCustomerDetails(customerId) {
  return apiRequest(`/api/customers/${customerId}`)
}

export function updateCustomerKyc(customerId, kycStatus, kycNotes = '') {
  return apiRequest(`/api/customers/${customerId}/kyc`, {
    method: 'PATCH',
    body: JSON.stringify({ kycStatus, kycNotes })
  })
}

/* ==================== ACCOUNTS ==================== */
export function getMyAccounts(params = {}) {
  const query = new URLSearchParams()
  if (params.status) query.set('status', params.status)
  if (params.accountType) query.set('accountType', params.accountType)
  if (params.customerId) query.set('customerId', params.customerId)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/accounts${suffix}`)
}

export function getAccountDetails(accountId) {
  return apiRequest(`/api/accounts/${accountId}`)
}

export function getAccountBalance(accountId) {
  return apiRequest(`/api/accounts/${accountId}/balance`)
}

export function lookupAccountNumber(accountNumber) {
  const query = new URLSearchParams({ accountNumber: String(accountNumber || '').trim() })
  return apiRequest(`/api/accounts/lookup?${query.toString()}`)
}

export function createBankAccount(accountData) {
  return apiRequest('/api/accounts', {
    method: 'POST',
    body: JSON.stringify(accountData)
  })
}

export function updateAccountStatus(accountId, status) {
  return apiRequest(`/api/accounts/${accountId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  })
}

export function updateAccountLimits(accountId, limits) {
  return apiRequest(`/api/accounts/${accountId}/limits`, {
    method: 'PATCH',
    body: JSON.stringify(limits)
  })
}

/* ==================== TRANSACTIONS ==================== */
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

export function getAccountTransactions(accountId, params = {}) {
  const query = buildTransactionSearchParams(params)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/accounts/${accountId}/transactions${suffix}`)
}

export function getTransactions(params = {}) {
  const query = buildTransactionSearchParams(params)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/transactions${suffix}`)
}

export function monitorTransactions(params = {}) {
  const query = new URLSearchParams()
  if (params.minAmount !== undefined && params.minAmount !== '') query.set('minAmount', String(params.minAmount))
  if (params.hours !== undefined && params.hours !== '') query.set('hours', String(params.hours))
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/transactions/monitor${suffix}`)
}

export function getTransactionReceipt(transactionId) {
  return apiRequest(`/api/transactions/${transactionId}/receipt`)
}

export function downloadTransactionReceiptTxt(transactionId, refId = 'receipt') {
  return downloadFile(`/api/transactions/${transactionId}/receipt?format=txt`, `receipt-${refId}.txt`)
}

export function getStatementPreview(params = {}) {
  const { accountId, ...rest } = params
  const query = buildTransactionSearchParams(rest)
  query.set('format', 'json')
  const path = accountId
    ? `/api/accounts/${accountId}/statement?${query.toString()}`
    : `/api/transactions/statement?${query.toString()}`
  return apiRequest(path)
}

export function downloadStatementFile(params = {}, format = 'csv') {
  const { accountId, ...rest } = params
  const query = buildTransactionSearchParams(rest)
  query.set('format', format)
  const path = accountId
    ? `/api/accounts/${accountId}/statement?${query.toString()}`
    : `/api/transactions/statement?${query.toString()}`
  return downloadFile(path, `statement-${new Date().toISOString().slice(0, 10)}.${format}`)
}

export function depositToAccount(payload) {
  return apiRequest('/api/transactions/deposit', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function withdrawFromAccount(payload) {
  return apiRequest('/api/transactions/withdraw', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function transferFunds(payload) {
  return apiRequest('/api/transactions/transfer', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

/* ==================== BENEFICIARIES ==================== */
export function getBeneficiaries(params = {}) {
  const query = new URLSearchParams()
  if (params.search) query.set('search', params.search)
  if (params.favorite) query.set('favorite', 'true')
  if (params.customerId) query.set('customerId', params.customerId)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/beneficiaries${suffix}`)
}

export function createBeneficiary(payload) {
  return apiRequest('/api/beneficiaries', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function updateBeneficiary(id, payload) {
  return apiRequest(`/api/beneficiaries/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  })
}

export function deleteBeneficiary(id) {
  return apiRequest(`/api/beneficiaries/${id}`, {
    method: 'DELETE'
  })
}

/* ==================== NOTIFICATIONS ==================== */
export function getNotifications(params = {}) {
  const query = new URLSearchParams()
  if (params.unreadOnly) query.set('unreadOnly', 'true')
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/notifications${suffix}`)
}

export function markNotificationRead(id) {
  return apiRequest(`/api/notifications/${id}/read`, {
    method: 'PATCH'
  })
}

export function markAllNotificationsRead() {
  return apiRequest('/api/notifications/read-all', {
    method: 'PATCH'
  })
}

/* ==================== LOANS ==================== */
export function applyForLoan(payload) {
  return apiRequest('/api/loans', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function getLoans(params = {}) {
  const query = new URLSearchParams()
  if (params.status) query.set('status', params.status)
  if (params.loanType) query.set('loanType', params.loanType)
  if (params.customerId) query.set('customerId', params.customerId)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/loans${suffix}`)
}

export function getLoanDetails(id) {
  return apiRequest(`/api/loans/${id}`)
}

export function reviewLoan(id, decision, reviewNotes = '') {
  return apiRequest(`/api/loans/${id}/review`, {
    method: 'PATCH',
    body: JSON.stringify({ decision, reviewNotes })
  })
}

export function repayLoan(id, amount) {
  const body = amount !== undefined && amount !== '' ? { amount: Number(amount) } : {}
  return apiRequest(`/api/loans/${id}/repay`, {
    method: 'POST',
    body: JSON.stringify(body)
  })
}

/* ==================== FIXED DEPOSITS ==================== */
export function createFixedDeposit(payload) {
  return apiRequest('/api/fixed-deposits', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function getFixedDeposits(params = {}) {
  const query = new URLSearchParams()
  if (params.status) query.set('status', params.status)
  if (params.customerId) query.set('customerId', params.customerId)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/fixed-deposits${suffix}`)
}

export function closeFixedDeposit(id) {
  return apiRequest(`/api/fixed-deposits/${id}/close`, {
    method: 'POST'
  })
}

/* ==================== REPORTS ==================== */
export function getTransactionReport(params = {}) {
  const query = new URLSearchParams()
  if (params.startDate) query.set('startDate', params.startDate)
  if (params.endDate) query.set('endDate', params.endDate)
  if (params.currency) query.set('currency', params.currency)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/reports/transactions${suffix}`)
}

export function getAccountActivityReport() {
  return apiRequest('/api/reports/accounts')
}

export function getLoanReport() {
  return apiRequest('/api/reports/loans')
}

export function downloadReportCsv(reportType = 'transactions') {
  return downloadFile(`/api/reports/export?reportType=${encodeURIComponent(reportType)}`, `${reportType}-report.csv`)
}

/* ==================== ADMIN ==================== */
export function getAdminDashboardSummary() {
  return apiRequest('/api/admin/dashboard-summary')
}

export function createAdminUser(userData) {
  return apiRequest('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(userData)
  })
}

export function getAdminUsers(params = {}) {
  const query = new URLSearchParams()
  if (params.role) query.set('role', params.role)
  if (params.isActive !== undefined && params.isActive !== '') query.set('isActive', String(params.isActive))
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/admin/users${suffix}`)
}

export function updateAdminUserRole(userId, role) {
  return apiRequest(`/api/admin/users/${userId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role })
  })
}

export function updateAdminUserStatus(userId, isActive) {
  return apiRequest(`/api/admin/users/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive })
  })
}

export function getAdminAuditLogs(params = {}) {
  const query = new URLSearchParams()
  if (params.action) query.set('action', params.action)
  if (params.startDate) query.set('startDate', params.startDate)
  if (params.endDate) query.set('endDate', params.endDate)
  if (params.limit) query.set('limit', String(params.limit))
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return apiRequest(`/api/admin/audit-logs${suffix}`)
}
