import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Calendar,
  ClipboardList,
  FileText,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  PiggyBank,
  ReceiptText,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  Wallet,
  X
} from 'lucide-react'
import { Brand } from './Brand'
import { firstName, getInitials, ROLE_LABELS } from '../utils/format'

const CUSTOMER_NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/accounts', label: 'My Accounts', icon: Wallet },
  { to: '/transactions', label: 'Transactions', icon: ReceiptText },
  { to: '/transfer', label: 'Fund Transfer', icon: ArrowLeftRight },
  { to: '/beneficiaries', label: 'Beneficiaries', icon: Users },
  { to: '/loans', label: 'Loans', icon: Landmark },
  { to: '/fixed-deposits', label: 'Fixed Deposits', icon: PiggyBank },
  { to: '/statements', label: 'Statements', icon: FileText },
  { to: '/notifications', label: 'Notifications', icon: Bell, badge: true },
  { to: '/profile', label: 'Profile', icon: UserRound }
]

const ADMIN_NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/accounts', label: 'Accounts', icon: Wallet },
  { to: '/transactions', label: 'Transactions', icon: ReceiptText },
  { to: '/loans', label: 'Loans', icon: Landmark },
  { to: '/fixed-deposits', label: 'Fixed Deposits', icon: PiggyBank },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/users', label: 'User Access', icon: ShieldCheck },
  { to: '/audit-logs', label: 'Audit Logs', icon: ClipboardList },
  { to: '/profile', label: 'Settings', icon: Settings }
]

const STAFF_NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/accounts', label: 'Accounts', icon: Wallet },
  { to: '/transactions', label: 'Transactions', icon: ReceiptText },
  { to: '/transfer', label: 'Fund Transfer', icon: ArrowLeftRight },
  { to: '/loans', label: 'Loans', icon: Landmark },
  { to: '/fixed-deposits', label: 'Fixed Deposits', icon: PiggyBank },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/notifications', label: 'Notifications', icon: Bell, badge: true },
  { to: '/profile', label: 'Settings', icon: Settings }
]

export default function AppShell({ user, unreadCount = 0, onLogout, pageTitle, pageSubtitle, children }) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const navItems =
    user?.role === 'admin' ? ADMIN_NAV : user?.role === 'bank_staff' ? STAFF_NAV : CUSTOMER_NAV

  const todayLabel = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })

  const defaultTitle = navItems.find((item) => location.pathname === item.to)?.label || 'Dashboard'
  const headerTitle = pageTitle || (user?.role === 'admin' && defaultTitle === 'Dashboard'
    ? 'Admin Dashboard'
    : user?.role === 'bank_staff' && defaultTitle === 'Dashboard'
    ? 'Staff Dashboard'
    : defaultTitle)
  const headerSub = pageSubtitle || (defaultTitle === 'Dashboard'
    ? `Welcome back, ${firstName(user?.name)}!`
    : `${ROLE_LABELS[user?.role] || 'Banking'} Workspace`)

  const handleNav = (to) => {
    navigate(to)
    setDrawerOpen(false)
  }

  return (
    <div className="sb-app">
      <div
        className={`sb-sidebar-overlay ${drawerOpen ? 'open' : ''}`}
        onClick={() => setDrawerOpen(false)}
      />

      <aside className={`sb-sidebar ${drawerOpen ? 'open' : ''}`}>
        <div className="sb-sidebar-brand">
          <button
            type="button"
            onClick={() => handleNav('/dashboard')}
            style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }}
          >
            <Brand light size="sm" />
          </button>
          <button
            type="button"
            className="sb-mobile-menu-btn"
            onClick={() => setDrawerOpen(false)}
            style={{ background: 'none', border: 0, color: '#fff', cursor: 'pointer' }}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        <div className="sb-sidebar-user">
          <div className="sb-avatar">{getInitials(user?.name)}</div>
          <div className="sb-sidebar-user-meta">
            <strong>{user?.name || 'User'}</strong>
            <span>{ROLE_LABELS[user?.role] || 'Customer'}</span>
          </div>
        </div>

        <nav className="sb-sidebar-nav" aria-label="Dashboard navigation">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = location.pathname === item.to
            return (
              <button
                key={item.to}
                type="button"
                className={`sb-nav-item ${isActive ? 'active' : ''}`}
                onClick={() => handleNav(item.to)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.badge && unreadCount > 0 && (
                  <span className="sb-nav-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="sb-sidebar-logout">
          <button type="button" className="sb-nav-item" onClick={onLogout}>
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="sb-main">
        <header className="sb-topbar">
          <div className="sb-topbar-left">
            <button
              type="button"
              className="sb-icon-btn sb-mobile-menu-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={19} />
            </button>
            <div>
              <h1>{headerTitle}</h1>
              <p>{headerSub}</p>
            </div>
          </div>

          <div className="sb-topbar-right">
            <div className="sb-date-pill">
              <Calendar size={14} />
              <span>Today ({todayLabel})</span>
            </div>
            <button
              type="button"
              className="sb-icon-btn"
              onClick={() => handleNav('/notifications')}
              aria-label="Notifications"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="sb-bell-dot">{unreadCount > 9 ? '9+' : unreadCount}</span>
              )}
            </button>
            <button
              type="button"
              className="sb-avatar sb-avatar-sm"
              style={{ border: 0, cursor: 'pointer' }}
              onClick={() => handleNav('/profile')}
              title={user?.name}
            >
              {getInitials(user?.name)}
            </button>
          </div>
        </header>

        <main className="sb-content">{children}</main>
      </div>
    </div>
  )
}
