import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, Mail,
  Phone, ShieldCheck, User
} from 'lucide-react'
import {
  forgotPasswordRequest,
  getGoogleAuthUrl,
  getProfile,
  loginRequest,
  registerRequest,
  resetPasswordRequest,
  updateCustomerProfile
} from '../api'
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

export function LoginPage({ onAuthenticated, notify }) {
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Real Forgot / Reset Password state wired to backend
  const [forgotOpen, setForgotOpen] = useState(false)
  const [resetStep, setResetStep] = useState('request') // 'request' | 'verify'
  const [resetEmail, setResetEmail] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [resetBusy, setResetBusy] = useState(false)
  const [resetError, setResetError] = useState('')
  const [resetSuccess, setResetSuccess] = useState('')

  const navigate = useNavigate()

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const authError = params.get('authError')
    if (authError) {
      setError(authError)
      navigate('/login', { replace: true })
    }
  }, [location.search, navigate])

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

  async function handleForgotSubmit(e) {
    e.preventDefault()
    setResetError('')
    setResetSuccess('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim())) {
      setResetError('Please enter a valid email address.')
      return
    }
    setResetBusy(true)
    try {
      const res = await forgotPasswordRequest(resetEmail.trim())
      setResetSuccess(res.message || 'If an account exists for that email, a 6-digit reset code has been sent.')
      setResetStep('verify')
    } catch (err) {
      setResetError(err.message || 'Unable to send reset code.')
    } finally {
      setResetBusy(false)
    }
  }

  async function handleResetSubmit(e) {
    e.preventDefault()
    setResetError('')
    setResetSuccess('')
    if (!resetCode.trim()) {
      setResetError('Please enter the 6-digit reset code from your email.')
      return
    }
    if (newPassword.length < 8) {
      setResetError('New password must contain at least 8 characters.')
      return
    }
    setResetBusy(true)
    try {
      const res = await resetPasswordRequest(resetEmail.trim(), resetCode.trim(), newPassword)
      notify?.(res.message || 'Password reset successful. Please sign in.', 'success')
      setEmail(resetEmail.trim())
      setForgotOpen(false)
      setResetStep('request')
      setResetCode('')
      setNewPassword('')
      setResetSuccess('')
    } catch (err) {
      setResetError(err.message || 'Unable to reset password.')
    } finally {
      setResetBusy(false)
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
          <p>Access your banking account</p>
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

          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', fontSize: 12.5 }}>
            <button
              type="button"
              className="sb-link"
              style={{ fontSize: 12.5 }}
              onClick={() => {
                setResetEmail(email)
                setResetError('')
                setResetSuccess('')
                setResetStep('request')
                setForgotOpen(true)
              }}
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
            disabled={busy}
            onClick={() => { window.location.href = getGoogleAuthUrl() }}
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
        title={resetStep === 'request' ? 'Forgot Password' : 'Reset Password'}
        subtitle={
          resetStep === 'request'
            ? 'Enter your email to receive a 6-digit reset code'
            : 'Enter the 6-digit code sent to your email and your new password'
        }
        onClose={() => setForgotOpen(false)}
      >
        {resetStep === 'request' ? (
          <form className="sb-form-stack" onSubmit={handleForgotSubmit}>
            {resetError && <div className="sb-alert sb-alert-error"><AlertCircle size={16} /><span>{resetError}</span></div>}
            <div className="sb-field">
              <label className="sb-label">Registered Email Address</label>
              <input
                type="email"
                className="sb-input"
                placeholder="you@example.com"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="sb-btn sb-btn-navy sb-btn-full" disabled={resetBusy}>
              {resetBusy ? 'Sending code...' : 'Send Reset Code'}
            </button>
          </form>
        ) : (
          <form className="sb-form-stack" onSubmit={handleResetSubmit}>
            {resetSuccess && <div className="sb-alert sb-alert-success"><CheckCircle2 size={16} /><span>{resetSuccess}</span></div>}
            {resetError && <div className="sb-alert sb-alert-error"><AlertCircle size={16} /><span>{resetError}</span></div>}
            <div className="sb-field">
              <label className="sb-label">6-Digit Reset Code</label>
              <div className="sb-input-wrap">
                <span className="sb-input-icon"><ShieldCheck size={17} /></span>
                <input
                  type="text"
                  maxLength={6}
                  className="sb-input has-left"
                  placeholder="Enter 6-digit code"
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="sb-field">
              <label className="sb-label">New Password (min 8 characters)</label>
              <input
                type="password"
                className="sb-input"
                placeholder="At least 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="sb-btn sb-btn-teal sb-btn-full" disabled={resetBusy}>
              {resetBusy ? 'Resetting...' : 'Reset Password'}
            </button>
            <button
              type="button"
              className="sb-btn sb-btn-ghost sb-btn-sm sb-btn-full"
              onClick={() => { setResetStep('request'); setResetError(''); setResetSuccess('') }}
            >
              Request another code
            </button>
          </form>
        )}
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
    setError(''); setSuccess('')
    if (name.trim().length < 2) return setError('Please enter your full name (at least 2 characters).')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Please enter a valid email address.')
    if (password.length < 8) return setError('Password must contain at least 8 characters.')
    if (password !== confirmPassword) return setError('Passwords do not match.')

    setBusy(true)
    try {
      const result = await registerRequest(name.trim(), email.trim(), password)
      if (result.token && result.user) {
        localStorage.setItem('banking_token', result.token)
        localStorage.setItem('banking_user', JSON.stringify(result.user))
        if (mobile.trim()) {
          try { await updateCustomerProfile({ phone: mobile.trim() }) } catch {}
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
          {error && <div className="sb-alert sb-alert-error"><AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} /><span>{error}</span></div>}
          {success && <div className="sb-alert sb-alert-success"><CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} /><span>{success}</span></div>}

          <div className="sb-input-wrap">
            <span className="sb-input-icon"><User size={17} /></span>
            <input type="text" className="sb-input has-left" placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
          </div>
          <div className="sb-input-wrap">
            <span className="sb-input-icon"><Mail size={17} /></span>
            <input type="email" className="sb-input has-left" placeholder="Email Address" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </div>
          <div className="sb-input-wrap">
            <span className="sb-input-icon"><Phone size={17} /></span>
            <input type="tel" className="sb-input has-left" placeholder="Mobile Number (Optional)" value={mobile} onChange={(e) => setMobile(e.target.value)} autoComplete="tel" />
          </div>
          <div className="sb-input-wrap">
            <span className="sb-input-icon"><Lock size={17} /></span>
            <input type={showPassword ? 'text' : 'password'} className="sb-input has-left has-right" placeholder="Create Password (min. 8 chars)" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
            <button type="button" className="sb-input-action" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <div className="sb-input-wrap">
            <span className="sb-input-icon"><Lock size={17} /></span>
            <input type={showConfirm ? 'text' : 'password'} className="sb-input has-left has-right" placeholder="Confirm Password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" required />
            <button type="button" className="sb-input-action" onClick={() => setShowConfirm((v) => !v)} aria-label={showConfirm ? 'Hide password' : 'Show password'}>
              {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          <button type="submit" className="sb-btn sb-btn-navy sb-btn-full" disabled={busy}>
            {busy ? 'Creating Account...' : 'Register'}
          </button>

          <div className="sb-divider">OR</div>

          <button type="button" className="sb-google-btn" disabled={busy} onClick={() => { window.location.href = getGoogleAuthUrl() }}>
            <GoogleIcon />
            Continue with Google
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

export function GoogleAuthCallbackPage({ onAuthenticated, notify }) {
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    async function completeGoogleLogin() {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
      const token = hashParams.get('token')
      if (!token) {
        navigate('/login?authError=' + encodeURIComponent('Google Sign-In did not return a session token.'), { replace: true })
        return
      }
      try {
        localStorage.setItem('banking_token', token)
        const result = await getProfile()
        if (!active) return
        if (!result.user) throw new Error('Unable to load account profile.')
        localStorage.setItem('banking_user', JSON.stringify(result.user))
        onAuthenticated(result.user)
        notify?.(`Welcome back, ${result.user.name}!`, 'success')
        navigate('/dashboard', { replace: true })
      } catch (err) {
        localStorage.removeItem('banking_token')
        localStorage.removeItem('banking_user')
        if (active) {
          navigate('/login?authError=' + encodeURIComponent(err.message || 'Google Sign-In failed.'), { replace: true })
        }
      }
    }
    completeGoogleLogin()
    return () => { active = false }
  }, [navigate, onAuthenticated, notify])

  return (
    <main className="sb-auth-page">
      <div className="sb-auth-card">
        <div className="sb-auth-wave-top" style={{ paddingBottom: 34 }}>
          <Brand stacked />
          <h1>Completing Sign-In…</h1>
          <p>Verifying your Google account with SecureBank</p>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 22 }}>
            <div className="sb-spinner" />
          </div>
        </div>
        <div className="sb-auth-wave-bottom" />
      </div>
    </main>
  )
}
