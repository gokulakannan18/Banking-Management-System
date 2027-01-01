const CURRENCY_LOCALE = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB'
}

export function formatCurrency(amount, currency = 'USD', options = {}) {
  const code = String(currency || 'USD').toUpperCase()
  const value = Number(amount) || 0
  const locale = CURRENCY_LOCALE[code] || 'en-US'
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: options.decimals ?? 2,
      maximumFractionDigits: options.decimals ?? 2
    }).format(value)
  } catch {
    return `${code} ${value.toFixed(2)}`
  }
}

export function formatCompactCurrency(amount, currency = 'USD') {
  const code = String(currency || 'USD').toUpperCase()
  const value = Number(amount) || 0
  const symbol = code === 'INR' ? '₹' : code === 'EUR' ? '€' : code === 'GBP' ? '£' : '$'

  if (code === 'INR') {
    if (value >= 1e7) return `${symbol}${(value / 1e7).toFixed(2)}Cr`
    if (value >= 1e5) return `${symbol}${(value / 1e5).toFixed(1)}L`
    if (value >= 1e3) return `${symbol}${(value / 1e3).toFixed(1)}K`
    return `${symbol}${value.toFixed(0)}`
  }

  if (value >= 1e9) return `${symbol}${(value / 1e9).toFixed(2)}B`
  if (value >= 1e6) return `${symbol}${(value / 1e6).toFixed(2)}M`
  if (value >= 1e3) return `${symbol}${(value / 1e3).toFixed(1)}K`
  return `${symbol}${value.toFixed(0)}`
}

export function formatDateTime(iso) {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

export function formatDateParts(iso) {
  if (!iso) return { date: '—', time: '' }
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return { date: '—', time: '' }
  return {
    date: d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    time: d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  }
}

export function formatRelativeTime(iso) {
  if (!iso) return ''
  const now = Date.now()
  const then = new Date(iso).getTime()
  const diffSec = Math.max(0, Math.floor((now - then) / 1000))
  if (diffSec < 60) return 'just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} min${diffMin === 1 ? '' : 's'} ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? '' : 's'} ago`
  const diffDay = Math.floor(diffHr / 24)
  if (diffDay < 7) return `${diffDay} day${diffDay === 1 ? '' : 's'} ago`
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function getInitials(name = 'U') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U'
}

export function firstName(name = 'User') {
  return String(name).trim().split(/\s+/)[0] || 'User'
}

export const ROLE_LABELS = {
  customer: 'Customer',
  bank_staff: 'Bank Staff',
  admin: 'System Admin'
}

export const LOAN_RATE_MAP = {
  personal: 11.5,
  home: 8.2,
  auto: 9.5,
  education: 7.5,
  business: 12.0
}

export function calculateEmi(principal, annualRatePercent, tenureMonths) {
  const p = Number(principal) || 0
  const m = Number(tenureMonths) || 0
  if (p <= 0 || m <= 0) return { monthlyEmi: 0, totalPayable: 0, totalInterest: 0 }
  const r = annualRatePercent / 12 / 100
  const factor = Math.pow(1 + r, m)
  const monthlyEmi = r === 0 ? p / m : (p * r * factor) / (factor - 1)
  const roundedEmi = Math.round(monthlyEmi * 100) / 100
  const totalPayable = Math.round(roundedEmi * m * 100) / 100
  const totalInterest = Math.max(0, Math.round((totalPayable - p) * 100) / 100)
  return { monthlyEmi: roundedEmi, totalPayable, totalInterest }
}

export function getFdInterestRate(tenureMonths) {
  const m = Number(tenureMonths) || 0
  if (m >= 36) return 7.5
  if (m >= 12) return 6.75
  return 5.5
}

export function calculateFdMaturity(principal, tenureMonths) {
  const p = Number(principal) || 0
  const m = Number(tenureMonths) || 0
  const rate = getFdInterestRate(m)
  if (p <= 0 || m <= 0) return { rate, maturityAmount: 0, interestEarned: 0 }
  const maturityAmount = Math.round(p * (1 + (rate / 100) * (m / 12)) * 100) / 100
  const interestEarned = Math.max(0, Math.round((maturityAmount - p) * 100) / 100)
  return { rate, maturityAmount, interestEarned }
}

export function humanizeAuditAction(action) {
  const map = {
    ADMIN_SEEDED: 'Admin account seeded',
    USER_CREATED: 'New user created',
    ROLE_UPDATED: 'User role updated',
    STATUS_UPDATED: 'User status updated',
    PASSWORD_CHANGED: 'Password changed',
    PASSWORD_RESET_REQUESTED: 'Password reset requested',
    PASSWORD_RESET_COMPLETED: 'Password reset completed',
    GOOGLE_LOGIN: 'Google sign-in',
    PROFILE_UPDATED: 'Customer profile updated',
    KYC_UPDATED: 'KYC status updated',
    ACCOUNT_CREATED: 'New account created',
    ACCOUNT_STATUS_UPDATED: 'Account status updated',
    LIMITS_UPDATED: 'Account limits updated',
    TRANSACTION_CREATED: 'Transaction processed',
    BENEFICIARY_ADDED: 'Beneficiary added',
    BENEFICIARY_UPDATED: 'Beneficiary updated',
    BENEFICIARY_DELETED: 'Beneficiary removed',
    BENEFICIARY_REMOVED: 'Beneficiary removed',
    LOAN_APPLIED: 'Loan application submitted',
    LOAN_REVIEWED: 'Loan application reviewed',
    LOAN_REPAID: 'Loan repayment processed',
    FD_CREATED: 'Fixed deposit created',
    FD_CLOSED: 'Fixed deposit closed'
  }
  return map[action] || String(action || 'System event').replace(/_/g, ' ')
}
