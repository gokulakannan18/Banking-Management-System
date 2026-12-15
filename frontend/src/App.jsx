import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import {
  ArrowDownLeft, ArrowLeftRight, ArrowUpRight, BadgeCheck, Banknote,
  Bell, BriefcaseBusiness, Building2, CheckCircle2, ChevronRight,
  CircleHelp, CreditCard, Fingerprint, Landmark, LayoutDashboard,
  LockKeyhole, LogOut, Menu, ShieldCheck, Sparkles, UserRound,
  Users, Wallet, X
} from 'lucide-react'
import { getProfile, getRoleDashboard, loginRequest, registerRequest } from './api'
import CustomerManagement from './CustomerManagement'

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

function AuthLayout({ children, mode }) {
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

function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const navigate = useNavigate()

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
      const result = await registerRequest(
        name.trim(),
        email.trim(),
        password
      )

      setSuccess(
        result.message || 'Account created successfully. Please sign in.'
      )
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

  return <AuthLayout mode={mode}>
    <div className="form-heading">
      <span className="form-kicker">{mode === 'login' ? 'WELCOME BACK' : 'GET STARTED'}</span>
      <h2>{mode === 'login' ? 'Sign in to your account' : 'Create your account'}</h2>
      <p>{mode === 'login' ? 'Enter your details to securely access your banking space.' : 'Open your digital banking space in just a few steps.'}</p>
    </div>
    <div className="auth-tabs">
      <button className={mode === 'login' ? 'active' : ''} onClick={() => switchMode('login')} type="button">Sign in</button>
      <button className={mode === 'register' ? 'active' : ''} onClick={() => switchMode('register')} type="button">Create account</button>
    </div>
    <form className="auth-form" onSubmit={handleSubmit}>
      {mode === 'register' && <label>Full name<div className="input-wrap"><UserRound size={17}/><input value={name} onChange={e => setName(e.target.value)} placeholder="Enter your full name" autoComplete="name" required/></div></label>}
      <label>Email address<div className="input-wrap"><span className="input-at">@</span><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></div></label>
      <label>Password<div className="input-wrap"><LockKeyhole size={17}/><input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required/><button type="button" className="show-password" onClick={() => setShowPassword(v => !v)}>{showPassword ? 'Hide' : 'Show'}</button></div></label>
      {mode === 'register' && <div className="hint"><ShieldCheck size={14}/> Use at least 8 characters for your password.</div>}
      {error && <div className="alert error" role="alert">{error}</div>}
      {success && <div className="alert success">{success}</div>}
      <button className="primary-btn submit-btn" disabled={busy}>{busy ? <span className="spinner"/> : mode === 'login' ? 'Sign in securely' : 'Create customer account'}<ChevronRight size={17}/></button>
    </form>
    <div className="form-note"><ShieldCheck size={16}/><span>Your information is sent securely to the bank authentication service.</span></div>
    <p className="role-note">New registrations are created as <strong>Customer</strong> accounts. Staff and Admin access is assigned by an authorized administrator.</p>
  </AuthLayout>
}

function Dashboard({ user, onLogout }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [serverMessage, setServerMessage] = useState('Checking your access…')
  const [checking, setChecking] = useState(true)
  const role = user?.role
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    async function verify() {
      try {
        const profile = await getProfile()
        if (!active) return
        if (profile.user) {
          localStorage.setItem('banking_user', JSON.stringify(profile.user))
        }
        const result = await getRoleDashboard(role)
        if (active) setServerMessage(result.message || 'Your role access has been verified.')
      } catch (err) {
        if (active) {
          setServerMessage(err.message)
          if (err.message.includes('Invalid') || err.message.includes('Authentication') || err.message.includes('expired')) {
            onLogout(); navigate('/')
          }
        }
      } finally { if (active) setChecking(false) }
    }
    verify()
    return () => { active = false }
  }, [role])

  const roleTitle = roleNames[role] || 'User'
  const iconForRole = role === 'admin' ? <Users/> : role === 'bank_staff' ? <BriefcaseBusiness/> : <Wallet/>
  const navItems = [
    { icon: <LayoutDashboard size={18}/>, label: 'Overview', active: true },
    { icon: <CreditCard size={18}/>, label: 'Accounts', disabled: true },
    { icon: <ArrowLeftRight size={18}/>, label: 'Transactions', disabled: true },
    { icon: <UserRound size={18}/>, label: 'My profile', disabled: true }
  ]

  return <div className="app-shell">
    <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
      <div className="side-brand-row"><Brand/><button className="icon-btn mobile-close" onClick={() => setSidebarOpen(false)}><X/></button></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav">{navItems.map(item => <button key={item.label} className={`nav-item ${item.active ? 'selected' : ''}`} disabled={item.disabled}><span>{item.icon}</span>{item.label}{item.disabled && <small>SOON</small>}</button>)}</nav>
      <div className="sidebar-bottom">
        <div className="help-card"><CircleHelp size={19}/><strong>Need a hand?</strong><p>Our support team is here to help.</p><span>Support centre <ChevronRight size={13}/></span></div>
        <div className="side-user"><div className="avatar">{(user?.name || 'U').slice(0,1).toUpperCase()}</div><div className="user-meta"><strong>{user?.name || 'Bank user'}</strong><span>{roleTitle}</span></div><button className="icon-btn logout-icon" title="Sign out" onClick={onLogout}><LogOut size={17}/></button></div>
      </div>
    </aside>
    {sidebarOpen && <button className="sidebar-scrim" onClick={() => setSidebarOpen(false)} aria-label="Close navigation"/>}
    <main className="main-area">
      <header className="topbar"><button className="icon-btn menu-btn" onClick={() => setSidebarOpen(true)}><Menu/></button><div className="breadcrumb">Workspace <ChevronRight size={14}/> <strong>Overview</strong></div><div className="topbar-right"><span className="secure-pill"><span/> Secure session</span><button className="icon-btn notification-btn" aria-label="Notifications"><Bell size={18}/></button><div className="top-avatar">{(user?.name || 'U').slice(0,1).toUpperCase()}</div></div></header>
      <div className="dashboard-content">
        <div className="welcome-row"><div><span className="form-kicker">YOUR NORTHSTAR SPACE</span><h1>Good to see you, {user?.name?.split(' ')[0] || 'there'}.</h1><p>Here’s your secure {roleTitle.toLowerCase()} workspace.</p></div><div className="date-chip"><span className="date-dot"/>{new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</div></div>
        <section className="access-banner"><div className="access-icon">{iconForRole}</div><div className="access-copy"><span>ROLE-BASED ACCESS</span><h3>{roleTitle} workspace</h3><p>{checking ? 'Verifying your permissions with the server…' : serverMessage}</p></div><div className="verified"><BadgeCheck size={17}/>{checking ? 'Verifying' : 'Access checked'}</div></section>
        <div className="section-title"><div><h2>Your workspace</h2><p>Tools and services available for your account.</p></div><span className="phase-label">FOUNDATION · PHASE 1</span></div>
        <div className="feature-grid">
          <FeatureCard icon={<Fingerprint/>} title="Secure access" text="Your session is authenticated using the bank's JWT security service." tag="ACTIVE"/>
          <FeatureCard icon={<UserRound/>} title="Account identity" text="Your profile and assigned role are retrieved from the banking backend." tag="ACTIVE"/>
          <FeatureCard icon={<Building2/>} title="Banking services" text="Account, payments and transaction modules can be connected in the next phase." tag="COMING NEXT"/>
        </div>
        <div className="bottom-grid">
          <div className="info-panel"><div className="panel-icon"><ShieldCheck/></div><div><h3>Your access is protected</h3><p>Role permissions are checked by the server. This page does not grant additional privileges to your account.</p></div></div>
          <div className="account-panel"><span className="panel-overline">SIGNED IN AS</span><strong>{user?.email}</strong><span className="role-chip">{roleTitle}</span></div>
        </div>
        {role === 'customer' && (
  <CustomerManagement user={user} />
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
    <Route path="/dashboard" element={user ? <Dashboard user={user} onLogout={logout}/> : <Navigate to="/" replace/>}/>
    <Route path="*" element={<Navigate to={user ? '/dashboard' : '/'} replace/>}/>
  </Routes>
}