import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight, BadgeCheck, Banknote, BarChart3, BriefcaseBusiness,
  Building2, ChevronRight, CircleHelp, CreditCard, Fingerprint, Landmark,
  LayoutDashboard, LockKeyhole, LogOut, Menu, PiggyBank, ShieldCheck,
  Sparkles, UserRound, Users, Wallet, X, ClipboardList
} from 'lucide-react'
import {
  changePasswordRequest,
  forgotPasswordRequest,
  getGoogleAuthUrl,
  getProfile,
  getRoleDashboard,
  loginRequest,
  registerRequest,
  resetPasswordRequest
} from './api'
import CustomerManagement from './CustomerManagement'
import StaffManagement from './StaffManagement'
import AdminManagement from './AdminManagement'
import NotificationBell from './NotificationBell'

const roleNames = {
  customer: 'Customer',
  bank_staff: 'Bank Staff',
  admin: 'Administrator'
}
function Brand({ light = false }) {
  return <div className={`brand ${light ? 'brand-light' : ''}`}>
    <span className="brand-mark"><Landmark size={21} strokeWidth={2.2} /></span>
    <span>northstar<span className="brand-dot">.</span><small> BANKING</small></span>
  </div>
}

function AuthLayout({ children }) {
  return <main className="auth-shell">
    <section className="auth-visual">
      <div className="visual-top"><Brand light /><span className="secure-label"><ShieldCheck size={14}/> SECURE DIGITAL BANKING</span></div>
      <div className="visual-copy">
        <span className="eyebrow"><Sparkles size={14}/> BANKING, MADE CLEAR</span>
        <h1>Your money.<br/><em>Your direction.</em></h1>
        <p>A simpler, more confident way to stay connected to your finances. Secure access, thoughtful tools and support when you need it.</p>
      </div>
      <div className="visual-card">
        <div className="visual-card-top"><span>YOUR FINANCIAL SPACE</span><Fingerprint size={19}/></div>
        <div className="visual-card-line"><span className="mini-chip"></span><span className="mini-chip"></span><span className="mini-chip"></span></div>
        <div className="visual-card-bottom"><span>NORTHSTAR BANK</span><span>•••• &nbsp; •••• &nbsp; ••••</span></div>
      </div>
      <div className="visual-footer"><span>Thoughtful banking starts here.</span><span>MEMBER EXPERIENCE</span></div>
    </section>
    <section className="auth-panel">
      <div className="mobile-brand"><Brand /></div>
      <div className="auth-content">{children}</div>
      <footer className="auth-footer"><span>© 2026 Northstar Banking</span><span><LockKeyhole size={12}/> Protected connection</span></footer>
    </section>
  </main>
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"/>
      <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"/>
      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"/>
      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"/>
    </svg>
  )
}

function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const authError = params.get('authError')
    if (authError) {
      setError(authError)
      navigate('/', { replace: true })
    }
  }, [location.search, navigate])

  const switchMode = next => {
    setMode(next); setError(''); setSuccess('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (mode === 'register' && name.trim().length < 2) {
      setError('Please enter your full name.')
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.')
      return
    }

    if (mode === 'forgot') {
      setBusy(true)
      try {
        const result = await forgotPasswordRequest(email.trim())
        setSuccess(result.message || 'If an account exists for that email, a reset code has been sent.')
        setMode('reset')
        setPassword('')
      } catch (err) {
        setError(err.message || 'Unable to send password reset code.')
      } finally {
        setBusy(false)
      }
      return
    }

    if (mode === 'reset') {
      if (!resetCode.trim()) {
        setError('Please enter the 6-digit reset code from your email.')
        return
      }
      if (password.length < 8) {
        setError('Your new password must contain at least 8 characters.')
        return
      }
      setBusy(true)
      try {
        const result = await resetPasswordRequest(email.trim(), resetCode.trim(), password)
        setSuccess(result.message || 'Password reset successful. Please sign in.')
        setMode('login')
        setResetCode('')
        setPassword('')
      } catch (err) {
        setError(err.message || 'Unable to reset password.')
      } finally {
        setBusy(false)
      }
      return
    }

    if (mode === 'register' && password.length < 8) {
      setError('Your password must contain at least 8 characters.')
      return
    }

    if (!password) {
      setError('Please enter your password.')
      return
    }

    setBusy(true)

    try {
      if (mode === 'register') {
        const result = await registerRequest(name.trim(), email.trim(), password)
        setSuccess(result.message || 'Account created successfully. Please sign in.')
        setMode('login')
        setPassword('')
        setName('')
        return
      }

      const result = await loginRequest(email.trim(), password)
      if (!result.token || !result.user) {
        throw new Error('The server response did not include an authentication session.')
      }

      localStorage.setItem('banking_token', result.token)
      localStorage.setItem('banking_user', JSON.stringify(result.user))

      onAuthenticated(result.user)
      navigate('/dashboard')
    } catch (err) {
      setError(err.message || 'Unable to connect. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const headingCopy = mode === 'login'
    ? {
        kicker: 'WELCOME BACK',
        title: 'Sign in to your account',
        subtitle: 'Enter your details to securely access your banking space.'
      }
    : mode === 'register'
    ? {
        kicker: 'GET STARTED',
        title: 'Create your account',
        subtitle: 'Open your digital banking space in just a few steps.'
      }
    : mode === 'forgot'
    ? {
        kicker: 'ACCOUNT RECOVERY',
        title: 'Forgot your password?',
        subtitle: 'Enter your registered email address and we will email you a 6-digit reset code.'
      }
    : {
        kicker: 'SET NEW PASSWORD',
        title: 'Reset your password',
        subtitle: 'Enter the 6-digit code sent to your email along with your new password.'
      }

  return <AuthLayout>
    <div className="form-heading">
      <span className="form-kicker">{headingCopy.kicker}</span>
      <h2>{headingCopy.title}</h2>
      <p>{headingCopy.subtitle}</p>
    </div>

    {(mode === 'login' || mode === 'register') && (
      <div className="auth-tabs">
        <button className={mode === 'login' ? 'active' : ''} onClick={() => switchMode('login')} type="button">Sign in</button>
        <button className={mode === 'register' ? 'active' : ''} onClick={() => switchMode('register')} type="button">Create account</button>
      </div>
    )}

    <form className="auth-form" onSubmit={handleSubmit}>
      {mode === 'register' && (
        <label>
          Full name
          <div className="input-wrap">
            <UserRound size={17}/>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Enter your full name" autoComplete="name" required/>
          </div>
        </label>
      )}

      <label>
        Email address
        <div className="input-wrap">
          <span className="input-at">@</span>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/>
        </div>
      </label>

      {mode === 'reset' && (
        <label>
          6-digit reset code
          <div className="input-wrap">
            <ShieldCheck size={17}/>
            <input value={resetCode} onChange={e => setResetCode(e.target.value)} placeholder="Enter 6-digit code" maxLength={6} required/>
          </div>
        </label>
      )}

      {mode !== 'forgot' && (
        <div className="password-field-group">
          <label>
            {mode === 'reset' ? 'New password' : 'Password'}
            <div className="input-wrap">
              <LockKeyhole size={17}/>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder={mode === 'register' || mode === 'reset' ? 'At least 8 characters' : 'Enter your password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
              />
              <button type="button" className="show-password" onClick={() => setShowPassword(v => !v)}>{showPassword ? 'Hide' : 'Show'}</button>
            </div>
          </label>
          {mode === 'login' && (
            <div className="forgot-password-row">
              <button type="button" className="text-link-btn" onClick={() => switchMode('forgot')}>
                Forgot password?
              </button>
            </div>
          )}
        </div>
      )}

      {(mode === 'register' || mode === 'reset') && (
        <div className="hint"><ShieldCheck size={14}/> Use at least 8 characters for your password.</div>
      )}

      {error && <div className="alert error" role="alert">{error}</div>}
      {success && <div className="alert success">{success}</div>}

      <button className="primary-btn submit-btn" disabled={busy}>
        {busy ? <span className="spinner"/> : mode === 'login' ? 'Sign in securely' : mode === 'register' ? 'Create customer account' : mode === 'forgot' ? 'Send reset code' : 'Reset password'}
        <ChevronRight size={17}/>
      </button>
    </form>

    {(mode === 'login' || mode === 'register') && (
      <>
        <div className="auth-divider"><span>or</span></div>
        <button
          type="button"
          className="google-btn"
          disabled={busy}
          onClick={() => {
            window.location.href = getGoogleAuthUrl()
          }}
        >
          <GoogleIcon />
          <span>Continue with Google</span>
        </button>
      </>
    )}

    {(mode === 'forgot' || mode === 'reset') && (
      <div className="auth-subactions">
        {mode === 'reset' && (
          <button type="button" className="text-link-btn" onClick={() => switchMode('forgot')}>
            Request another code
          </button>
        )}
        <button type="button" className="text-link-btn" onClick={() => switchMode('login')}>
          Back to sign in
        </button>
      </div>
    )}

    <div className="form-note"><ShieldCheck size={16}/><span>Your information is sent securely to the bank authentication service.</span></div>
    <p className="role-note">New registrations are created as <strong>Customer</strong> accounts. Staff and Admin access is assigned by an authorized administrator.</p>
  </AuthLayout>
}

function GoogleAuthCallback({ onAuthenticated }) {
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    async function completeGoogleLogin() {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
      const token = hashParams.get('token')

      if (!token) {
        navigate('/?authError=' + encodeURIComponent('Google Sign-In did not return a session token.'), { replace: true })
        return
      }

      try {
        localStorage.setItem('banking_token', token)
        const result = await getProfile()
        if (!active) return
        if (!result.user) {
          throw new Error('Unable to load account profile.')
        }
        localStorage.setItem('banking_user', JSON.stringify(result.user))
        onAuthenticated(result.user)
        navigate('/dashboard', { replace: true })
      } catch (err) {
        localStorage.removeItem('banking_token')
        localStorage.removeItem('banking_user')
        if (active) {
          navigate('/?authError=' + encodeURIComponent(err.message || 'Google Sign-In failed.'), { replace: true })
        }
      }
    }
    completeGoogleLogin()
    return () => { active = false }
  }, [navigate, onAuthenticated])

  return (
    <AuthLayout>
      <div className="form-heading">
        <span className="form-kicker">GOOGLE SIGN-IN</span>
        <h2>Completing sign-in…</h2>
        <p>Please wait while we verify your Google account with Northstar Banking.</p>
      </div>
    </AuthLayout>
  )
}

function Dashboard({ user, onUserUpdate, onLogout }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [serverMessage, setServerMessage] = useState('Checking your access…')
  const [checking, setChecking] = useState(true)
  const [showPasswordPanel, setShowPasswordPanel] = useState(false)
  const [notifyRefreshKey, setNotifyRefreshKey] = useState(0)
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' })
  const [pwStatus, setPwStatus] = useState({ msg: '', err: '', busy: false })
  const role = user?.role
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  useEffect(() => {
    let active = true
    async function verify() {
      try {
        const profile = await getProfile()
        if (!active) return
        if (profile.user) {
          localStorage.setItem('banking_user', JSON.stringify(profile.user))
          onUserUpdate(profile.user)
        }
        const verifiedRole = profile.user?.role || role
        const result = await getRoleDashboard(verifiedRole)
        if (active) setServerMessage(result.message || 'Your role access has been verified.')
      } catch (err) {
        if (active) {
          setServerMessage(err.message)
          if (
            err.message.includes('Invalid') ||
            err.message.includes('Authentication') ||
            err.message.includes('expired') ||
            err.message.includes('deactivated')
          ) {
            onLogout(); navigate('/')
          }
        }
      } finally { if (active) setChecking(false) }
    }
    verify()
    return () => { active = false }
  }, [role])

  async function handleChangePassword(e) {
    e.preventDefault()
    setPwStatus({ msg: '', err: '', busy: true })
    try {
      const res = await changePasswordRequest(pwForm.currentPassword, pwForm.newPassword)
      if (res.user) {
        localStorage.setItem('banking_user', JSON.stringify(res.user))
        onUserUpdate(res.user)
      }
      setPwForm({ currentPassword: '', newPassword: '' })
      setPwStatus({ msg: res.message || 'Password updated.', err: '', busy: false })
    } catch (err) {
      setPwStatus({ msg: '', err: err.message || 'Failed to update password.', busy: false })
    }
  }

  const roleTitle = roleNames[role] || 'User'
  const iconForRole = role === 'admin' ? <Users/> : role === 'bank_staff' ? <BriefcaseBusiness/> : <Wallet/>

  const navItems = role === 'customer'
    ? [
        { id: 'overview', path: '/dashboard', icon: <LayoutDashboard size={18}/>, label: 'Overview' },
        { id: 'profile', path: '/dashboard/profile', icon: <UserRound size={18}/>, label: 'My Profile' },
        { id: 'accounts', path: '/dashboard/accounts', icon: <CreditCard size={18}/>, label: 'My Accounts' },
        { id: 'beneficiaries', path: '/dashboard/beneficiaries', icon: <Users size={18}/>, label: 'Beneficiaries' },
        { id: 'transactions', path: '/dashboard/transactions', icon: <ArrowLeftRight size={18}/>, label: 'Transactions' },
        { id: 'loans', path: '/dashboard/loans', icon: <Banknote size={18}/>, label: 'Loans' },
        { id: 'fixed_deposits', path: '/dashboard/fixed-deposits', icon: <PiggyBank size={18}/>, label: 'Fixed Deposits' }
      ]
    : role === 'bank_staff'
    ? [
        { id: 'overview', path: '/dashboard', icon: <LayoutDashboard size={18}/>, label: 'Overview' },
        { id: 'customers', path: '/dashboard/customers', icon: <Users size={18}/>, label: 'Customers & KYC' },
        { id: 'accounts', path: '/dashboard/accounts', icon: <CreditCard size={18}/>, label: 'Bank Accounts' },
        { id: 'transactions', path: '/dashboard/transactions', icon: <ArrowLeftRight size={18}/>, label: 'Transactions' },
        { id: 'loans', path: '/dashboard/loans', icon: <Banknote size={18}/>, label: 'Loans' },
        { id: 'fixed_deposits', path: '/dashboard/fixed-deposits', icon: <PiggyBank size={18}/>, label: 'Fixed Deposits' },
        { id: 'reports', path: '/dashboard/reports', icon: <BarChart3 size={18}/>, label: 'Monitoring & Reports' }
      ]
    : [
        { id: 'overview', path: '/dashboard', icon: <LayoutDashboard size={18}/>, label: 'Overview' },
        { id: 'users', path: '/dashboard/users', icon: <Users size={18}/>, label: 'Staff & Users' },
        { id: 'audit', path: '/dashboard/audit-logs', icon: <ClipboardList size={18}/>, label: 'Audit Logs' },
        { id: 'customers', path: '/dashboard/customers', icon: <UserRound size={18}/>, label: 'Customers & KYC' },
        { id: 'accounts', path: '/dashboard/accounts', icon: <CreditCard size={18}/>, label: 'Bank Accounts' },
        { id: 'transactions', path: '/dashboard/transactions', icon: <ArrowLeftRight size={18}/>, label: 'Transactions' },
        { id: 'loans', path: '/dashboard/loans', icon: <Banknote size={18}/>, label: 'Loans' },
        { id: 'fixed_deposits', path: '/dashboard/fixed-deposits', icon: <PiggyBank size={18}/>, label: 'Fixed Deposits' },
        { id: 'reports', path: '/dashboard/reports', icon: <BarChart3 size={18}/>, label: 'Monitoring & Reports' }
      ]

  const currentPath = location.pathname.replace(/\/+$/, '') || '/'
  const activeItem = navItems.find(item => item.path === currentPath)

  if (!activeItem) {
    return <Navigate to="/dashboard" replace />
  }

  const activeNav = activeItem.id

  function navigateToSection(sectionId) {
    const target = navItems.find(item => item.id === sectionId)
    if (target) {
      navigate(target.path)
    }
  }

  return <div className="app-shell">
    <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
      <div className="side-brand-row"><Brand/><button type="button" className="icon-btn mobile-close" onClick={() => setSidebarOpen(false)}><X/></button></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav">
        {navItems.map(item => (
          <button
            type="button"
            key={item.id}
            className={`nav-item ${activeNav === item.id ? 'selected' : ''}`}
            onClick={() => {
              navigate(item.path)
              setSidebarOpen(false)
            }}
          >
            <span>{item.icon}</span>{item.label}
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card"><CircleHelp size={19}/><strong>Security Settings</strong><p>Update your login password anytime.</p><span className="link-action" onClick={() => setShowPasswordPanel(v => !v)}>{showPasswordPanel ? 'Hide password form' : 'Change password'} <ChevronRight size={13}/></span></div>
        <div className="side-user"><div className="avatar">{(user?.name || 'U').slice(0,1).toUpperCase()}</div><div className="user-meta"><strong>{user?.name || 'Bank user'}</strong><span>{roleTitle}</span></div><button type="button" className="icon-btn logout-icon" title="Sign out" onClick={onLogout}><LogOut size={17}/></button></div>
      </div>
    </aside>
    {sidebarOpen && <button type="button" className="sidebar-scrim" onClick={() => setSidebarOpen(false)} aria-label="Close navigation"/>}
    <main className="main-area">
      <header className="topbar"><button type="button" className="icon-btn menu-btn" onClick={() => setSidebarOpen(true)}><Menu/></button><div className="breadcrumb">Workspace <ChevronRight size={14}/> <strong>{activeItem.label}</strong></div><div className="topbar-right"><span className="secure-pill"><span/> Secure session</span><NotificationBell refreshKey={notifyRefreshKey} /><div className="top-avatar">{(user?.name || 'U').slice(0,1).toUpperCase()}</div></div></header>
      <div className="dashboard-content">
        {user?.mustChangePassword && (
          <div className="alert error" style={{ marginBottom: 18 }}>
            Your account uses a temporary password. Please update your password below.
          </div>
        )}

        {(showPasswordPanel || user?.mustChangePassword) && (
          <form className="customer-management" style={{ marginTop: 0, marginBottom: 24 }} onSubmit={handleChangePassword}>
            <div className="management-panel-heading">
              <div>
                <h3>Change Password</h3>
                <p>Choose a strong password of at least 8 characters.</p>
              </div>
              {!user?.mustChangePassword && (
                <button type="button" className="secondary-btn" onClick={() => setShowPasswordPanel(false)}>Close</button>
              )}
            </div>
            {pwStatus.msg && <div className="alert success">{pwStatus.msg}</div>}
            {pwStatus.err && <div className="alert error">{pwStatus.err}</div>}
            <div className="management-grid">
              <label>
                Current Password
                <input
                  type="password"
                  value={pwForm.currentPassword}
                  onChange={e => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                  required
                />
              </label>
              <label>
                New Password
                <input
                  type="password"
                  minLength={8}
                  value={pwForm.newPassword}
                  onChange={e => setPwForm({ ...pwForm, newPassword: e.target.value })}
                  required
                />
              </label>
            </div>
            <button type="submit" className="primary-btn" disabled={pwStatus.busy}>
              {pwStatus.busy ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}

        {activeNav === 'overview' && (
          <>
            <div className="welcome-row"><div><span className="form-kicker">YOUR NORTHSTAR SPACE</span><h1>Good to see you, {user?.name?.split(' ')[0] || 'there'}.</h1><p>Here’s your secure {roleTitle.toLowerCase()} workspace.</p></div><div className="date-chip"><span className="date-dot"/>{new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</div></div>
            <section className="access-banner"><div className="access-icon">{iconForRole}</div><div className="access-copy"><span>ROLE-BASED ACCESS</span><h3>{roleTitle} workspace</h3><p>{checking ? 'Verifying your permissions with the server…' : serverMessage}</p></div><div className="verified"><BadgeCheck size={17}/>{checking ? 'Verifying' : 'Access checked'}</div></section>
            <div className="section-title"><div><h2>Your workspace</h2><p>Tools and services available for your account.</p></div><span className="phase-label">ROLE VERIFIED · ACTIVE</span></div>
            <div className="feature-grid">
              <FeatureCard icon={<Fingerprint/>} title="Secure access" text="Your session is authenticated using the bank's JWT security service." tag="ACTIVE"/>
              <FeatureCard icon={<UserRound/>} title="Account identity" text="Your profile and assigned role are retrieved from the banking backend." tag="ACTIVE"/>
              <FeatureCard icon={<Building2/>} title="Banking services" text="Customer profile, KYC, bank accounts, balances and transactions are live." tag="ACTIVE"/>
            </div>
            <div className="bottom-grid">
              <div className="info-panel"><div className="panel-icon"><ShieldCheck/></div><div><h3>Your access is protected</h3><p>Role permissions are checked by the server. This page does not grant additional privileges to your account.</p></div></div>
              <div className="account-panel"><span className="panel-overline">SIGNED IN AS</span><strong>{user?.email}</strong><span className="role-chip">{roleTitle}</span></div>
            </div>
          </>
        )}

        {role === 'customer' && activeNav !== 'overview' && (
          <CustomerManagement
            user={user}
            forcedTab={activeNav}
            onTabChange={navigateToSection}
            onUserUpdate={onUserUpdate}
            onNotifyRefresh={() => setNotifyRefreshKey(k => k + 1)}
          />
        )}

        {role === 'bank_staff' && activeNav !== 'overview' && (
          <StaffManagement
            role={role}
            forcedTab={activeNav}
            onTabChange={navigateToSection}
            onNotifyRefresh={() => setNotifyRefreshKey(k => k + 1)}
          />
        )}

        {role === 'admin' && (activeNav === 'users' || activeNav === 'audit') && (
          <AdminManagement
            currentUser={user}
            forcedTab={activeNav}
            onTabChange={tab => navigateToSection(tab === 'audit' ? 'audit' : 'users')}
          />
        )}

        {role === 'admin' && ['customers', 'accounts', 'transactions', 'loans', 'fixed_deposits', 'reports'].includes(activeNav) && (
          <StaffManagement
            role={role}
            forcedTab={activeNav}
            onTabChange={navigateToSection}
            onNotifyRefresh={() => setNotifyRefreshKey(k => k + 1)}
          />
        )}

        <footer className="dashboard-footer"><span>© 2026 Northstar Banking</span><span>Designed for a clearer banking experience</span></footer>
      </div>
    </main>
  </div>
}

function FeatureCard({ icon, title, text, tag }) {
  return <article className="feature-card"><div className="feature-top"><span className="feature-icon">{icon}</span><span className={`feature-tag ${tag === 'ACTIVE' ? 'tag-active' : ''}`}>{tag}</span></div><h3>{title}</h3><p>{text}</p><div className="feature-line"/></article>
}

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('banking_user') || 'null') } catch { return null }
  })
  function logout() {
    localStorage.removeItem('banking_token')
    localStorage.removeItem('banking_user')
    setUser(null)
  }
  return <Routes>
    <Route path="/" element={user ? <Navigate to="/dashboard" replace/> : <AuthPage onAuthenticated={setUser}/>}/>
    <Route path="/auth/google-success" element={<GoogleAuthCallback onAuthenticated={setUser}/>}/>
    <Route path="/dashboard/*" element={user ? <Dashboard user={user} onUserUpdate={setUser} onLogout={logout}/> : <Navigate to="/" replace/>}/>
    <Route path="*" element={<Navigate to={user ? '/dashboard' : '/'} replace/>}/>
  </Routes>
}
