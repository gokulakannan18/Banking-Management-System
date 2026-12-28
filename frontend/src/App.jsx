import { useCallback, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { getNotifications, getProfile } from './api'
import AppShell from './components/AppShell'
import { ToastStack } from './components/ui'
import LandingPage from './pages/LandingPage'
import { LoginPage, RegisterPage, SelectRolePage } from './pages/AuthPages'
import CustomerDashboard from './pages/CustomerDashboard'
import AdminDashboard from './pages/AdminDashboard'
import AccountsPage from './pages/AccountsPage'
import TransferPage from './pages/TransferPage'
import TransactionsPage from './pages/TransactionsPage'
import StatementsPage from './pages/StatementsPage'
import BeneficiariesPage from './pages/BeneficiariesPage'
import LoansPage from './pages/LoansPage'
import FixedDepositsPage from './pages/FixedDepositsPage'
import NotificationsPage from './pages/NotificationsPage'
import ProfilePage from './pages/ProfilePage'
import CustomersPage from './pages/CustomersPage'
import ReportsPage from './pages/ReportsPage'
import UsersPage from './pages/UsersPage'
import AuditLogsPage from './pages/AuditLogsPage'

function ProtectedLayout({ user, unreadCount, onLogout, children }) {
  if (!user) return <Navigate to="/login" replace />
  return (
    <AppShell user={user} unreadCount={unreadCount} onLogout={onLogout}>
      {children}
    </AppShell>
  )
}

function RoleGuard({ user, allow, children }) {
  if (!user) return <Navigate to="/login" replace />
  if (!allow.includes(user.role)) return <Navigate to="/dashboard" replace />
  return children
}

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const cached = localStorage.getItem('banking_user')
      return cached ? JSON.parse(cached) : null
    } catch {
      return null
    }
  })
  const [booting, setBooting] = useState(() => Boolean(localStorage.getItem('banking_token')))
  const [unreadCount, setUnreadCount] = useState(0)
  const [toasts, setToasts] = useState([])
  const navigate = useNavigate()

  const notify = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random()}`
    setToasts((prev) => [...prev.slice(-3), { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3800)
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const refreshUnread = useCallback(async () => {
    if (!localStorage.getItem('banking_token')) return
    try {
      const res = await getNotifications({ unreadOnly: true })
      setUnreadCount(res.unreadCount || 0)
    } catch {
      // silent
    }
  }, [])

  useEffect(() => {
    const token = localStorage.getItem('banking_token')
    if (!token) {
      setBooting(false)
      return
    }
    getProfile()
      .then((res) => {
        if (res.user) {
          setUser(res.user)
          localStorage.setItem('banking_user', JSON.stringify(res.user))
        }
      })
      .catch(() => {
        localStorage.removeItem('banking_token')
        localStorage.removeItem('banking_user')
        setUser(null)
      })
      .finally(() => setBooting(false))
  }, [])

  useEffect(() => {
    if (user) {
      refreshUnread()
    } else {
      setUnreadCount(0)
    }
  }, [user, refreshUnread])

  const handleLogout = useCallback(() => {
    localStorage.removeItem('banking_token')
    localStorage.removeItem('banking_user')
    setUser(null)
    setUnreadCount(0)
    notify('You have been logged out.', 'info')
    navigate('/')
  }, [navigate, notify])

  if (booting) {
    return (
      <div className="sb-center-loader">
        <div className="sb-spinner" />
        <span>Securing your SecureBank session...</span>
      </div>
    )
  }

  return (
    <>
      <Routes>
        <Route path="/" element={<LandingPage user={user} />} />
        <Route
          path="/login"
          element={
            user ? <Navigate to="/dashboard" replace /> : <LoginPage onAuthenticated={setUser} notify={notify} />
          }
        />
        <Route
          path="/register"
          element={
            user ? <Navigate to="/dashboard" replace /> : <RegisterPage onAuthenticated={setUser} notify={notify} />
          }
        />
        <Route path="/select-role" element={<SelectRolePage />} />

        <Route
          path="/dashboard"
          element={
            <ProtectedLayout user={user} unreadCount={unreadCount} onLogout={handleLogout}>
              {user?.role === 'customer' ? (
                <CustomerDashboard user={user} notify={notify} />
              ) : (
                <AdminDashboard user={user} notify={notify} />
              )}
            </ProtectedLayout>
          }
        />

        <Route
          path="/accounts"
          element={
            <ProtectedLayout user={user} unreadCount={unreadCount} onLogout={handleLogout}>
              <AccountsPage user={user} notify={notify} />
            </ProtectedLayout>
          }
        />

        <Route
          path="/transactions"
          element={
            <ProtectedLayout user={user} unreadCount={unreadCount} onLogout={handleLogout}>
              <TransactionsPage user={user} notify={notify} />
            </ProtectedLayout>
          }
        />

        <Route
          path="/transfer"
          element={
            <ProtectedLayout user={user} unreadCount={unreadCount} onLogout={handleLogout}>
              <TransferPage notify={notify} />
            </ProtectedLayout>
          }
        />

        <Route
          path="/beneficiaries"
          element={
            <ProtectedLayout user={user} unreadCount={unreadCount} onLogout={handleLogout}>
              <BeneficiariesPage user={user} notify={notify} />
            </ProtectedLayout>
          }
        />

        <Route
          path="/loans"
          element={
            <ProtectedLayout user={user} unreadCount={unreadCount} onLogout={handleLogout}>
              <LoansPage user={user} notify={notify} />
            </ProtectedLayout>
          }
        />

        <Route
          path="/fixed-deposits"
          element={
            <ProtectedLayout user={user} unreadCount={unreadCount} onLogout={handleLogout}>
              <FixedDepositsPage notify={notify} />
            </ProtectedLayout>
          }
        />

        <Route
          path="/statements"
          element={
            <ProtectedLayout user={user} unreadCount={unreadCount} onLogout={handleLogout}>
              <StatementsPage notify={notify} />
            </ProtectedLayout>
          }
        />

        <Route
          path="/notifications"
          element={
            <ProtectedLayout user={user} unreadCount={unreadCount} onLogout={handleLogout}>
              <NotificationsPage onUnreadChange={setUnreadCount} notify={notify} />
            </ProtectedLayout>
          }
        />

        <Route
          path="/profile"
          element={
            <ProtectedLayout user={user} unreadCount={unreadCount} onLogout={handleLogout}>
              <ProfilePage user={user} onUserUpdated={setUser} notify={notify} />
            </ProtectedLayout>
          }
        />

        <Route
          path="/customers"
          element={
            <RoleGuard user={user} allow={['bank_staff', 'admin']}>
              <ProtectedLayout user={user} unreadCount={unreadCount} onLogout={handleLogout}>
                <CustomersPage notify={notify} />
              </ProtectedLayout>
            </RoleGuard>
          }
        />

        <Route
          path="/reports"
          element={
            <RoleGuard user={user} allow={['bank_staff', 'admin']}>
              <ProtectedLayout user={user} unreadCount={unreadCount} onLogout={handleLogout}>
                <ReportsPage notify={notify} />
              </ProtectedLayout>
            </RoleGuard>
          }
        />

        <Route
          path="/users"
          element={
            <RoleGuard user={user} allow={['admin']}>
              <ProtectedLayout user={user} unreadCount={unreadCount} onLogout={handleLogout}>
                <UsersPage user={user} notify={notify} />
              </ProtectedLayout>
            </RoleGuard>
          }
        />

        <Route
          path="/audit-logs"
          element={
            <RoleGuard user={user} allow={['admin']}>
              <ProtectedLayout user={user} unreadCount={unreadCount} onLogout={handleLogout}>
                <AuditLogsPage notify={notify} />
              </ProtectedLayout>
            </RoleGuard>
          }
        />

        <Route path="*" element={<Navigate to={user ? '/dashboard' : '/'} replace />} />
      </Routes>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  )
}
