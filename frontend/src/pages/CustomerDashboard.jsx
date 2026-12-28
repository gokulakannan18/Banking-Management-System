import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  Plus,
  UserPlus,
  Wallet
} from 'lucide-react'
import {
  createBeneficiary,
  depositToAccount,
  getMyAccounts,
  getTransactions,
  withdrawFromAccount
} from '../api'
import { formatCurrency, formatDateTime } from '../utils/format'
import { EmptyState, Modal } from '../components/ui'
import ReceiptModal from '../components/ReceiptModal'

export default function CustomerDashboard({ user, notify }) {
  const [accounts, setAccounts] = useState([])
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [hideBalance, setHideBalance] = useState(false)
  const [activeAction, setActiveAction] = useState(null) // 'deposit' | 'withdraw' | 'beneficiary'
  const [selectedReceiptId, setSelectedReceiptId] = useState(null)
  const [busy, setBusy] = useState(false)

  const [txForm, setTxForm] = useState({ accountId: '', amount: '', description: '' })
  const [benForm, setBenForm] = useState({ nickname: '', accountNumber: '', bankName: 'SecureBank', isFavorite: false })

  const navigate = useNavigate()

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [accRes, txRes] = await Promise.all([
        getMyAccounts(),
        getTransactions({ limit: 6, sort: 'newest' })
      ])
      const accList = accRes.accounts || []
      setAccounts(accList)
      setTransactions(txRes.transactions || [])
      const firstActive = accList.find((a) => a.status === 'active') || accList[0]
      if (firstActive) {
        setTxForm((prev) => ({ ...prev, accountId: prev.accountId || firstActive._id }))
      }
    } catch (err) {
      notify?.(err.message || 'Failed to load dashboard data.', 'error')
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    loadData()
  }, [loadData])

  const activeAccounts = useMemo(() => accounts.filter((a) => a.status === 'active'), [accounts])
  const primaryAccount = activeAccounts[0] || accounts[0]
  const displayCurrency = primaryAccount?.currency || 'USD'

  const totalBalance = useMemo(() => {
    return accounts
      .filter((a) => a.status !== 'closed')
      .reduce((sum, a) => sum + (Number(a.balance) || 0), 0)
  }, [accounts])

  const lastFour = primaryAccount?.accountNumber
    ? primaryAccount.accountNumber.slice(-4)
    : '0000'

  async function handleCashAction(e) {
    e.preventDefault()
    if (!txForm.accountId) return notify?.('Please select an account.', 'error')
    const amount = Number(txForm.amount)
    if (!Number.isFinite(amount) || amount < 0.01) {
      return notify?.('Enter an amount of at least 0.01.', 'error')
    }
    setBusy(true)
    try {
      const fn = activeAction === 'deposit' ? depositToAccount : withdrawFromAccount
      const res = await fn({
        accountId: txForm.accountId,
        amount,
        description: txForm.description || (activeAction === 'deposit' ? 'Cash deposit' : 'Cash withdrawal')
      })
      notify?.(res.message || 'Transaction completed!', 'success')
      setActiveAction(null)
      setTxForm((prev) => ({ ...prev, amount: '', description: '' }))
      loadData()
    } catch (err) {
      notify?.(err.message || 'Transaction failed.', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleAddBeneficiary(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await createBeneficiary(benForm)
      notify?.(res.message || 'Beneficiary added!', 'success')
      setActiveAction(null)
      setBenForm({ nickname: '', accountNumber: '', bankName: 'SecureBank', isFavorite: false })
    } catch (err) {
      notify?.(err.message || 'Could not add beneficiary.', 'error')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="sb-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 60 }}>
        <div className="sb-spinner" />
        <span style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>Loading your accounts and activity...</span>
      </div>
    )
  }

  return (
    <>
      <section className="sb-balance-hero">
        <div style={{ position: 'relative', zIndex: 2 }}>
          <div className="sb-balance-label">Total Balance</div>
          <div className="sb-balance-value-row">
            <div className="sb-balance-amount tabular">
              {hideBalance ? '•••••••••' : formatCurrency(totalBalance, displayCurrency)}
            </div>
            <button
              type="button"
              className="sb-eye-toggle"
              onClick={() => setHideBalance((v) => !v)}
              aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
            >
              {hideBalance ? <Eye size={17} /> : <EyeOff size={17} />}
            </button>
          </div>
          <div className="sb-balance-sub">
            <span>{activeAccounts.length} Active Account{activeAccounts.length === 1 ? '' : 's'}</span>
            {primaryAccount && (
              <span>• Primary: {primaryAccount.accountNumber}</span>
            )}
            <span>• {user?.email}</span>
          </div>
        </div>

        <div className="sb-virtual-card" aria-label="Primary account virtual card">
          <div className="sb-virtual-card-top">
            <span>SecureBank</span>
            <span className="sb-card-chip" />
          </div>
          <div className="sb-virtual-card-num tabular">•••• &nbsp;•••• &nbsp;{lastFour}</div>
          <div className="sb-virtual-card-foot">
            <span style={{ textTransform: 'capitalize' }}>
              {primaryAccount?.accountType?.replace('_', ' ') || 'Digital Account'}
            </span>
            <span className="sb-visa-mark">VISA</span>
          </div>
        </div>
      </section>

      <section className="sb-quick-actions">
        <button
          type="button"
          className="sb-quick-btn"
          onClick={() => {
            if (!activeAccounts.length) return navigate('/accounts')
            setActiveAction('deposit')
          }}
        >
          <span className="sb-quick-icon" style={{ background: '#E2F6F3', color: '#0D9488' }}>
            <ArrowDownLeft size={21} />
          </span>
          Deposit
        </button>

        <button
          type="button"
          className="sb-quick-btn"
          onClick={() => {
            if (!activeAccounts.length) return navigate('/accounts')
            setActiveAction('withdraw')
          }}
        >
          <span className="sb-quick-icon" style={{ background: '#FDECEC', color: '#DC2626' }}>
            <ArrowUpRight size={21} />
          </span>
          Withdraw
        </button>

        <button type="button" className="sb-quick-btn" onClick={() => navigate('/transfer')}>
          <span className="sb-quick-icon" style={{ background: '#F2ECFF', color: '#7C3AED' }}>
            <ArrowLeftRight size={21} />
          </span>
          Transfer
        </button>

        <button type="button" className="sb-quick-btn" onClick={() => setActiveAction('beneficiary')}>
          <span className="sb-quick-icon" style={{ background: '#E5F7F0', color: '#059669' }}>
            <UserPlus size={21} />
          </span>
          Add Beneficiary
        </button>
      </section>

      <section className="sb-card">
        <div className="sb-card-header">
          <div className="sb-card-title">Recent Transactions</div>
          <button type="button" className="sb-link" onClick={() => navigate('/transactions')}>
            View All <ArrowRight size={15} />
          </button>
        </div>

        {transactions.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No transactions yet"
            description={
              accounts.length === 0
                ? 'Open your first bank account to start depositing, withdrawing, and transferring funds.'
                : 'Make a deposit, withdrawal, or fund transfer to see your activity here.'
            }
            action={
              <button
                type="button"
                className="sb-btn sb-btn-teal sb-btn-sm"
                onClick={() => navigate(accounts.length === 0 ? '/accounts' : '/transfer')}
              >
                <Plus size={15} /> {accounts.length === 0 ? 'Open an Account' : 'Transfer Money'}
              </button>
            }
          />
        ) : (
          <div className="sb-tx-list">
            {transactions.map((tx) => {
              const isCredit = tx.direction === 'credit'
              const isDeposit = tx.type === 'deposit'
              const isTransfer = tx.type === 'transfer'
              const iconBg = isDeposit ? '#E5F7F0' : isTransfer ? '#EBF3FF' : '#FDECEC'
              const iconColor = isDeposit ? '#059669' : isTransfer ? '#2563EB' : '#DC2626'
              const Icon = isDeposit ? Landmark : isTransfer ? ArrowLeftRight : CreditCard
              return (
                <div
                  key={tx._id}
                  className="sb-tx-row"
                  onClick={() => setSelectedReceiptId(tx._id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setSelectedReceiptId(tx._id)}
                >
                  <div className="sb-tx-icon" style={{ background: iconBg, color: iconColor }}>
                    <Icon size={18} />
                  </div>
                  <div className="sb-tx-info">
                    <strong>{tx.description || `${tx.type} transaction`}</strong>
                    <span>{formatDateTime(tx.createdAt)} · {tx.referenceId}</span>
                  </div>
                  <div className={`sb-tx-amount tabular ${isCredit ? 'sb-amount-credit' : 'sb-amount-debit'}`}>
                    {isCredit ? '+' : '-'}{formatCurrency(tx.amount, tx.currency)}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <Modal
        open={activeAction === 'deposit' || activeAction === 'withdraw'}
        title={activeAction === 'deposit' ? 'Deposit Funds' : 'Withdraw Funds'}
        subtitle={
          activeAction === 'deposit'
            ? 'Credit money directly into an active account'
            : 'Withdraw funds within your daily transaction limit'
        }
        onClose={() => setActiveAction(null)}
      >
        <form className="sb-form-stack" onSubmit={handleCashAction}>
          <div className="sb-field">
            <label className="sb-label">Select Account</label>
            <select
              className="sb-select"
              value={txForm.accountId}
              onChange={(e) => setTxForm({ ...txForm, accountId: e.target.value })}
              required
            >
              {activeAccounts.map((acc) => (
                <option key={acc._id} value={acc._id}>
                  {acc.accountNumber} ({formatCurrency(acc.balance, acc.currency)})
                </option>
              ))}
            </select>
          </div>
          <div className="sb-field">
            <label className="sb-label">Amount</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              className="sb-input"
              placeholder="Enter amount"
              value={txForm.amount}
              onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })}
              required
            />
          </div>
          <div className="sb-field">
            <label className="sb-label">Description (Optional)</label>
            <input
              type="text"
              className="sb-input"
              placeholder={activeAction === 'deposit' ? 'Cash deposit' : 'ATM withdrawal'}
              value={txForm.description}
              onChange={(e) => setTxForm({ ...txForm, description: e.target.value })}
            />
          </div>
          <button
            type="submit"
            className={`sb-btn ${activeAction === 'deposit' ? 'sb-btn-teal' : 'sb-btn-navy'} sb-btn-full`}
            disabled={busy}
          >
            {busy ? 'Processing...' : activeAction === 'deposit' ? 'Confirm Deposit' : 'Confirm Withdrawal'}
          </button>
        </form>
      </Modal>

      <Modal
        open={activeAction === 'beneficiary'}
        title="Add Beneficiary"
        subtitle="Save a trusted account number for quick transfers"
        onClose={() => setActiveAction(null)}
      >
        <form className="sb-form-stack" onSubmit={handleAddBeneficiary}>
          <div className="sb-field">
            <label className="sb-label">Nickname</label>
            <input
              type="text"
              className="sb-input"
              placeholder="e.g. Rohan Savings"
              value={benForm.nickname}
              onChange={(e) => setBenForm({ ...benForm, nickname: e.target.value })}
              required
            />
          </div>
          <div className="sb-field">
            <label className="sb-label">Account Number</label>
            <input
              type="text"
              className="sb-input"
              placeholder="e.g. NS1234567890"
              value={benForm.accountNumber}
              onChange={(e) => setBenForm({ ...benForm, accountNumber: e.target.value.toUpperCase() })}
              required
            />
          </div>
          <div className="sb-field">
            <label className="sb-label">Bank Name</label>
            <input
              type="text"
              className="sb-input"
              value={benForm.bankName}
              onChange={(e) => setBenForm({ ...benForm, bankName: e.target.value })}
            />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={benForm.isFavorite}
              onChange={(e) => setBenForm({ ...benForm, isFavorite: e.target.checked })}
            />
            Mark as favorite beneficiary
          </label>
          <button type="submit" className="sb-btn sb-btn-teal sb-btn-full" disabled={busy}>
            {busy ? 'Saving...' : 'Save Beneficiary'}
          </button>
        </form>
      </Modal>

      <ReceiptModal
        transactionId={selectedReceiptId}
        onClose={() => setSelectedReceiptId(null)}
        notify={notify}
      />
    </>
  )
}
