import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  Shield,
  User,
  Users
} from 'lucide-react'
import { loginRequest, registerRequest, updateCustomerProfile } from '../api'
import { Brand } from '../components/Brand'
import { Modal } from '../components/ui'

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
      <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
    </svg>
  )
}

const ROLE_OPTIONS = [
  {
    value: 'customer',
    title: 'Customer',
    desc: 'Manage your accounts, transactions and services',
    icon: User,
    color: '#0D9488',
    bg: '#DFF5F2'
  },
  {
    value: 'bank_staff',
    title: 'Bank Staff',
    desc: 'Handle customer requests, accounts and operations',
    icon: Users,
    color: '#7C3AED',
    bg: '#F2ECFF'
  },
  {
    value: 'admin',
    title: 'Admin',
    desc: 'Manage users, accounts, reports and audit logs',
    icon: Shield,
    color: '#D97706',
    bg: '#FEF4E2'
  }
]

export function LoginPage({ onAuthenticated, notify }) {
  const [searchParams] = useSearchParams()
  const preselectedRole = searchParams.get('role')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [forgotOpen, setForgotOpen] = useState(false)
  const navigate = useNavigate()

  const roleBadgeLabel =
    preselectedRole === 'bank_staff'
      ? 'Bank Staff Sign In'
      : preselectedRole === 'admin'
      ? 'Admin Sign In'
      : preselectedRole === 'customer'
      ? 'Customer Sign In'
      : null

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    if (!password) {
      setError('Please enter your password.')
      return
    }

    setBusy(true)
    try {
      const result = await loginRequest(email.trim(), password)
      if (!result.token || !result.user) {
        throw new Error('Server response missing authentication session.')
      }
      localStorage.setItem('banking_token', result.token)
      localStorage.setItem('banking_user', JSON.stringify(result.user))
      onAuthenticated(result.user)
      notify?.(`Welcome back, ${result.user.name}!`, 'success')
      navigate('/dashboard')
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please check your credentials.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="sb-auth-page">
      <Link to="/" className="sb-btn sb-btn-outline sb-btn-sm sb-auth-back">
        <ArrowLeft size={15} /> Back to Home
      </Link>

      <div className="sb-auth-card">
        <div className="sb-auth-wave-top">
          <Brand stacked />
          <h1>Login</h1>
          <p>{roleBadgeLabel || 'Access your banking account'}</p>
        </div>

        <form className="sb-auth-body" onSubmit={handleSubmit} noValidate>
          {error && (
            <div className="sb-alert sb-alert-error">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <div className="sb-input-wrap">
            <span className="sb-input-icon"><Mail size={17} /></span>
            <input
              type="email"
              className="sb-input has-left"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="sb-input-wrap">
            <span className="sb-input-icon"><Lock size={17} /></span>
            <input
              type={showPassword ? 'text' : 'password'}
              className="sb-input has-left has-right"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="sb-input-action"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
            <Link to="/select-role" style={{ color: 'var(--teal-600)', fontWeight: 600 }}>
              Select Role
            </Link>
            <button
              type="button"
              className="sb-link"
              style={{ fontSize: 12.5 }}
              onClick={() => setForgotOpen(true)}
            >
              Forgot Password?
            </button>
          </div>

          <button type="submit" className="sb-btn sb-btn-navy sb-btn-full" disabled={busy}>
            {busy ? 'Signing in...' : 'Login'}
          </button>

          <div className="sb-divider">OR</div>

          <button
            type="button"
            className="sb-google-btn"
            onClick={() => notify?.('Use your registered email & password to sign in with the SecureBank backend.', 'info')}
          >
            <GoogleIcon />
            Continue with Google
          </button>

          <div className="sb-auth-foot" style={{ marginTop: 4 }}>
            Don&apos;t have an account? <Link to="/register">Register</Link>
          </div>
        </form>
        <div className="sb-auth-wave-bottom" />
      </div>

      <Modal
        open={forgotOpen}
        title="Password Reset Assistance"
        subtitle="Contact your administrator or bank branch to reset access"
        onClose={() => setForgotOpen(false)}
      >
        <div className="sb-form-stack">
          <div className="sb-alert sb-alert-info">
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              Self-service email reset is not enabled on the current backend API. If you are
              signed in, you can change your password anytime from <strong>Profile &amp; Settings</strong>.
            </span>
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            For locked or forgotten passwords, please reach out to your SecureBank administrator
            or email <strong>support@securebank.local</strong>.
          </p>
          <button type="button" className="sb-btn sb-btn-navy sb-btn-full" onClick={() => setForgotOpen(false)}>
            Got it
          </button>
        </div>
      </Modal>
    </main>
  )
}

export function RegisterPage({ onAuthenticated, notify }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [mobile, setMobile] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    if (password.length < 8) {
      setError('Password must contain at least 8 characters.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setBusy(true)
    try {
      const result = await registerRequest(name.trim(), email.trim(), password)
      if (result.token && result.user) {
        localStorage.setItem('banking_token', result.token)
        localStorage.setItem('banking_user', JSON.stringify(result.user))

        if (mobile.trim()) {
          try {
            await updateCustomerProfile({ phone: mobile.trim() })
          } catch {
            // Non-blocking: customer can still update phone inside Profile
          }
        }

        onAuthenticated(result.user)
        notify?.('Account created! Welcome to SecureBank.', 'success')
        navigate('/dashboard')
        return
      }

      setSuccess(result.message || 'Account created successfully. Please login.')
      setTimeout(() => navigate('/login'), 1000)
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="sb-auth-page">
      <Link to="/" className="sb-btn sb-btn-outline sb-btn-sm sb-auth-back">
        <ArrowLeft size={15} /> Back to Home
      </Link>

      <div className="sb-auth-card">
        <div className="sb-auth-wave-top">
          <Brand stacked />
          <h1>Create an Account</h1>
          <p>Register to start banking with us</p>
        </div>

        <form className="sb-auth-body" onSubmit={handleSubmit} noValidate>
          {error && (
            <div className="sb-alert sb-alert-error">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="sb-alert sb-alert-success">
              <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{success}</span>
            </div>
          )}

          <div className="sb-input-wrap">
            <span className="sb-input-icon"><User size={17} /></span>
            <input
              type="text"
              className="sb-input has-left"
              placeholder="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
            />
          </div>

          <div className="sb-input-wrap">
            <span className="sb-input-icon"><Mail size={17} /></span>
            <input
              type="email"
              className="sb-input has-left"
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="sb-input-wrap">
            <span className="sb-input-icon"><Phone size={17} /></span>
            <input
              type="tel"
              className="sb-input has-left"
              placeholder="Mobile Number (Optional)"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              autoComplete="tel"
            />
          </div>

          <div className="sb-input-wrap">
            <span className="sb-input-icon"><Lock size={17} /></span>
            <input
              type={showPassword ? 'text' : 'password'}
              className="sb-input has-left has-right"
              placeholder="Create Password (min. 8 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
            <button
              type="button"
              className="sb-input-action"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          <div className="sb-input-wrap">
            <span className="sb-input-icon"><Lock size={17} /></span>
            <input
              type={showConfirm ? 'text' : 'password'}
              className="sb-input has-left has-right"
              placeholder="Confirm Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
            <button
              type="button"
              className="sb-input-action"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={showConfirm ? 'Hide password' : 'Show password'}
            >
              {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          <button type="submit" className="sb-btn sb-btn-navy sb-btn-full" disabled={busy}>
            {busy ? 'Creating Account...' : 'Register'}
          </button>

          <div className="sb-auth-foot" style={{ marginTop: 4 }}>
            Already have an account? <Link to="/login">Login</Link>
          </div>
        </form>
        <div className="sb-auth-wave-bottom" />
      </div>
    </main>
  )
}

export function SelectRolePage() {
  const [selected, setSelected] = useState('customer')
  const navigate = useNavigate()

  return (
    <main className="sb-auth-page">
      <Link to="/" className="sb-btn sb-btn-outline sb-btn-sm sb-auth-back">
        <ArrowLeft size={15} /> Back to Home
      </Link>

      <div className="sb-auth-card">
        <div className="sb-auth-wave-top">
          <Brand stacked />
          <h1>Select Your Role</h1>
          <p>Choose how you want to access the system</p>
        </div>

        <div className="sb-auth-body">
          <div className="sb-role-list" role="radiogroup" aria-label="Select Role">
            {ROLE_OPTIONS.map((role) => {
              const Icon = role.icon
              const isSelected = selected === role.value
              return (
                <button
                  key={role.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`sb-role-option ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelected(role.value)}
                >
                  <span className="sb-role-icon" style={{ background: role.bg, color: role.color }}>
                    <Icon size={22} />
                  </span>
                  <span className="sb-role-copy">
                    <h4>{role.title}</h4>
                    <p>{role.desc}</p>
                  </span>
                  <span className="sb-radio-dot" />
                </button>
              )
            })}
          </div>

          <button
            type="button"
            className="sb-btn sb-btn-navy sb-btn-full"
            style={{ marginTop: 6 }}
            onClick={() => navigate(`/login?role=${selected}`)}
          >
            Continue
          </button>

          <p className="sb-form-hint" style={{ textAlign: 'center' }}>
            Your account&apos;s verified role is enforced automatically after sign in.
          </p>
        </div>
        <div className="sb-auth-wave-bottom" />
      </div>
    </main>
  )
}
