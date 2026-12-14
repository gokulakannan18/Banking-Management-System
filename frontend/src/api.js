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