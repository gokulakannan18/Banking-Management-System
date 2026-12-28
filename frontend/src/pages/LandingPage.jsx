import { Link } from 'react-router-dom'
import {
  ArrowLeftRight,
  ArrowRight,
  Banknote,
  ChevronDown,
  FileText,
  Landmark,
  LockKeyhole,
  PhoneCall,
  PiggyBank,
  ShieldCheck,
  Sparkles,
  Users
} from 'lucide-react'
import { Brand } from '../components/Brand'

const FEATURES = [
  {
    title: 'Secure Banking',
    desc: 'With advanced protection',
    icon: ShieldCheck,
    color: '#0D9488',
    bg: '#E3F7F4'
  },
  {
    title: 'Quick Transactions',
    desc: 'Transfer, deposit & withdraw',
    icon: ArrowLeftRight,
    color: '#2563EB',
    bg: '#EBF3FF'
  },
  {
    title: 'Manage Loans',
    desc: 'Apply and track loans',
    icon: Landmark,
    color: '#7C3AED',
    bg: '#F2ECFF'
  },
  {
    title: 'Fixed Deposits',
    desc: 'Grow your savings',
    icon: PiggyBank,
    color: '#059669',
    bg: '#E5F7F0'
  }
]

const SERVICES = [
  {
    title: 'Savings & Checking Accounts',
    desc: 'Open and manage accounts online with real-time balances, status controls, and daily limit protection.',
    icon: Landmark,
    bg: '#E3F7F4',
    color: '#0D9488'
  },
  {
    title: 'Instant Fund Transfers',
    desc: 'Send money to any account number, saved beneficiary, or between your own accounts with full audit receipts.',
    icon: ArrowLeftRight,
    bg: '#EBF3FF',
    color: '#2563EB'
  },
  {
    title: 'Loan Services & EMI Tracking',
    desc: 'Apply for Personal, Home, Auto, Education, or Business loans with transparent rates and instant EMI estimates.',
    icon: Banknote,
    bg: '#FEF4E2',
    color: '#D97706'
  },
  {
    title: 'Fixed Deposits',
    desc: 'Lock in competitive tenure-based rates up to 7.50% p.a. and track guaranteed maturity amounts in real time.',
    icon: PiggyBank,
    bg: '#E5F7F0',
    color: '#059669'
  },
  {
    title: 'Statements & Reports',
    desc: 'Preview detailed account statements and export CSV, TXT, or printable PDF reports in one click.',
    icon: FileText,
    bg: '#F2ECFF',
    color: '#7C3AED'
  },
  {
    title: 'Role-Based Access Control',
    desc: 'Dedicated workspaces for Customers, Bank Staff, and Administrators with complete audit log transparency.',
    icon: Users,
    bg: '#FDECEC',
    color: '#DC2626'
  }
]

export default function LandingPage({ user }) {
  const scrollTo = (id) => {
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="sb-landing" id="home">
      <header className="sb-navbar">
        <div className="sb-navbar-inner">
          <Link to="/" aria-label="SecureBank Home">
            <Brand size="md" />
          </Link>

          <nav className="sb-nav-links" aria-label="Primary navigation">
            <button type="button" className="sb-nav-link" style={{ background: 'none', border: 0 }} onClick={() => scrollTo('home')}>
              Home
            </button>
            <button type="button" className="sb-nav-link" style={{ background: 'none', border: 0 }} onClick={() => scrollTo('about')}>
              About
            </button>
            <button type="button" className="sb-nav-link" style={{ background: 'none', border: 0 }} onClick={() => scrollTo('services')}>
              Services <ChevronDown size={15} />
            </button>
            <button type="button" className="sb-nav-link" style={{ background: 'none', border: 0 }} onClick={() => scrollTo('support')}>
              Support
            </button>
          </nav>

          <div className="sb-nav-actions">
            {user ? (
              <Link to="/dashboard" className="sb-btn sb-btn-teal sb-btn-sm">
                Go to Dashboard <ArrowRight size={15} />
              </Link>
            ) : (
              <>
                <Link to="/login" className="sb-btn sb-btn-outline sb-btn-sm">
                  Login
                </Link>
                <Link to="/register" className="sb-btn sb-btn-navy sb-btn-sm">
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="sb-hero-wrap">
        <section className="sb-hero">
          <img
            src="/hero-bank.jpg"
            alt="SecureBank 3D banking illustration"
            className="sb-hero-bg-img"
          />
          <div className="sb-hero-scrim" aria-hidden="true" />
          <div className="sb-hero-copy">
            <h1>
              Banking<br />
              <span className="accent">Management</span><br />
              System
            </h1>
            <p>
              A secure and reliable platform to manage accounts, transactions,
              loans, deposits and more — anytime, anywhere.
            </p>
            <div className="sb-hero-ctas">
              <Link to={user ? '/dashboard' : '/register'} className="sb-btn sb-btn-teal sb-btn-lg">
                Open an Account <ArrowRight size={18} />
              </Link>
              <button
                type="button"
                className="sb-btn sb-hero-outline-btn sb-btn-lg"
                onClick={() => scrollTo('services')}
              >
                Explore Services
              </button>
            </div>
          </div>
        </section>
      </div>

      <div className="sb-feature-strip-wrap">
        <div className="sb-feature-strip">
          {FEATURES.map(({ title, desc, icon: Icon, color, bg }) => (
            <div className="sb-feature-item" key={title}>
              <div className="sb-feature-icon" style={{ background: bg, color }}>
                <Icon size={22} />
              </div>
              <div>
                <h4>{title}</h4>
                <p>{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <section className="sb-landing-section" id="services">
        <div className="sb-section-head">
          <span className="sb-section-eyebrow">COMPLETE SUITE</span>
          <h2>Everything your bank needs, in one workspace</h2>
          <p>
            Built with real-time ledger updates, JWT role security, KYC verification,
            loan workflows, fixed deposits, and downloadable statements.
          </p>
        </div>
        <div className="sb-services-grid">
          {SERVICES.map(({ title, desc, icon: Icon, bg, color }) => (
            <div className="sb-service-card" key={title}>
              <div className="sb-feature-icon" style={{ background: bg, color }}>
                <Icon size={22} />
              </div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="sb-landing-section" id="about">
        <div className="sb-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 28, alignItems: 'center', padding: 34 }}>
          <div>
            <span className="sb-section-eyebrow">BUILT FOR TRUST</span>
            <h2 style={{ fontSize: 28, fontWeight: 800, marginBottom: 12 }}>
              Modern digital banking for customers, staff & admins
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14.5, lineHeight: 1.65, marginBottom: 18 }}>
              SecureBank combines an intuitive customer portal with powerful back-office
              KYC reviews, account controls, transaction monitoring, loan approvals,
              and immutable audit logs.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/select-role" className="sb-btn sb-btn-navy">
                Choose Your Role <ArrowRight size={16} />
              </Link>
              <Link to="/login" className="sb-btn sb-btn-outline">
                Sign In
              </Link>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
            <div className="sb-summary-tile">
              <small>Security Standard</small>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--teal-600)' }}>
                <LockKeyhole size={18} /> JWT + RBAC
              </strong>
            </div>
            <div className="sb-summary-tile">
              <small>FD Rates Up To</small>
              <strong style={{ color: 'var(--green-600)' }}>7.50% p.a.</strong>
            </div>
            <div className="sb-summary-tile">
              <small>Loan Types</small>
              <strong style={{ color: 'var(--navy-900)' }}>5 Tailored</strong>
            </div>
            <div className="sb-summary-tile">
              <small>Audit Coverage</small>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--blue-600)' }}>
                <Sparkles size={18} /> 100% Logged
              </strong>
            </div>
          </div>
        </div>
      </section>

      <section className="sb-landing-section" id="support">
        <div className="sb-support-banner">
          <div>
            <h2>Need help accessing your account?</h2>
            <p>
              Our support team assists with KYC verification, loan queries, account limits, and security resets.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/register" className="sb-btn sb-btn-teal">
              Get Started <ArrowRight size={16} />
            </Link>
            <a href="mailto:support@securebank.local" className="sb-btn sb-hero-outline-btn">
              <PhoneCall size={16} /> support@securebank.local
            </a>
          </div>
        </div>
      </section>

      <footer className="sb-landing-footer">
        <div className="sb-landing-footer-inner">
          <Brand light size="sm" />
          <span>© 2026 SecureBank — Banking Management System</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={15} /> Encrypted Role-Protected Access
          </span>
        </div>
      </footer>
    </div>
  )
}
