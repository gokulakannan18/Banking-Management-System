import { useEffect, useState } from 'react'
import {
  Users, CreditCard, RefreshCw, Search, ShieldCheck,
  CheckCircle2, XCircle, Plus, LockKeyhole, Ban,
  ArrowLeftRight, ArrowDownLeft, ArrowUpRight, FileText,
  SlidersHorizontal, Landmark, PiggyBank, BarChart3
} from 'lucide-react'
import {
  getAllCustomers,
  getCustomerDetails,
  updateCustomerKyc,
  getMyAccounts,
  createBankAccount,
  updateAccountStatus,
  updateAccountLimits,
  getTransactions,
  getTransactionReceipt,
  getStatementPreview,
  downloadStatementCsv
} from './api'
import {
  TransactionFilterBar,
  ReceiptModal,
  StatementModal,
  triggerBlobDownload
} from './TransactionTools'
import {
  LoansPanel,
  FixedDepositsPanel,
  ReportsAndMonitoringPanel
} from './BankingProducts'

const DEFAULT_STAFF_TX_FILTERS = {
  search: '',
  accountId: '',
  type: '',
  direction: '',
  startDate: '',
  endDate: '',
  minAmount: '',
  maxAmount: '',
  sort: 'newest'
}

export default function StaffManagement({ role = 'bank_staff', forcedTab, onTabChange, onNotifyRefresh }) {
  const [activeTab, setActiveTab] = useState(forcedTab || 'customers')
  const [customers, setCustomers] = useState([])
  const [accounts, setAccounts] = useState([])
  const [transactions, setTransactions] = useState([])
  const [txTotalCount, setTxTotalCount] = useState(0)
  const [txSummary, setTxSummary] = useState(null)
  const [txFilters, setTxFilters] = useState(DEFAULT_STAFF_TX_FILTERS)
  const [search, setSearch] = useState('')
  const [kycFilter, setKycFilter] = useState('')
  const [accountStatusFilter, setAccountStatusFilter] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [kycNotes, setKycNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [activeReceipt, setActiveReceipt] = useState(null)
  const [activeStatement, setActiveStatement] = useState(null)
  const [limitEditAccount, setLimitEditAccount] = useState(null)
  const [limitForm, setLimitForm] = useState({ dailyTransactionLimit: 10000, dailyTransferLimit: 5000 })

  const [showOpenForm, setShowOpenForm] = useState(false)
  const [openForm, setOpenForm] = useState({
    customerId: '',
    accountType: 'savings',
    initialDeposit: 0,
    currency: 'USD',
    branchName: 'Main Branch'
  })

  useEffect(() => {
    if (forcedTab) setActiveTab(forcedTab)
  }, [forcedTab])

  function selectTab(tab) {
    setActiveTab(tab)
    if (onTabChange) onTabChange(tab)
  }

  async function loadAll(nextTxFilters = txFilters) {
    setLoading(true)
    setError('')
    try {
      const [custRes, accRes, txRes] = await Promise.all([
        getAllCustomers({ search: search.trim(), kycStatus: kycFilter }),
        getMyAccounts(),
        getTransactions(nextTxFilters)
      ])
      setCustomers(custRes.customers || [])
      setAccounts(accRes.accounts || [])
      setTransactions(txRes.transactions || [])
      setTxTotalCount(txRes.totalCount ?? (txRes.transactions || []).length)
      setTxSummary(txRes.summary || null)
    } catch (err) {
      setError(err.message || 'Unable to load customer and account records.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [kycFilter])

  const displayedAccounts = accountStatusFilter
    ? accounts.filter(acc => acc.status === accountStatusFilter)
    : accounts

  async function handleInspectCustomer(customerId) {
    setError('')
    setMessage('')
    try {
      const detail = await getCustomerDetails(customerId)
      setSelectedCustomer(detail)
      setKycNotes(detail.profile?.kycNotes || '')
    } catch (err) {
      setError(err.message || 'Unable to load customer details.')
    }
  }

  async function handleKycDecision(customerId, kycStatus) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await updateCustomerKyc(customerId, kycStatus, kycNotes)
      setMessage(res.message || `Customer KYC marked ${kycStatus}.`)
      await handleInspectCustomer(customerId)
      await loadAll()
    } catch (err) {
      setError(err.message || 'Unable to update KYC status.')
    } finally {
      setBusy(false)
    }
  }

  async function handleOpenAccount(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await createBankAccount({
        ...openForm,
        initialDeposit: Number(openForm.initialDeposit)
      })
      setMessage(res.message || 'Bank account created successfully.')
      setShowOpenForm(false)
      setOpenForm({
        customerId: '',
        accountType: 'savings',
        initialDeposit: 0,
        currency: 'USD',
        branchName: 'Main Branch'
      })
      await loadAll()
    } catch (err) {
      setError(err.message || 'Unable to open bank account.')
    } finally {
      setBusy(false)
    }
  }

  async function handleAccountStatus(accountId, status) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await updateAccountStatus(accountId, status)
      setMessage(res.message || `Account updated to ${status}.`)
      await loadAll()
      if (onNotifyRefresh) onNotifyRefresh()
    } catch (err) {
      setError(err.message || 'Unable to update account status.')
    } finally {
      setBusy(false)
    }
  }

  function handleOpenLimitsModal(account) {
    setLimitEditAccount(account)
    setLimitForm({
      dailyTransactionLimit: account.dailyTransactionLimit ?? 10000,
      dailyTransferLimit: account.dailyTransferLimit ?? 5000
    })
  }

  async function handleSaveLimits(e) {
    e.preventDefault()
    if (!limitEditAccount) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await updateAccountLimits(limitEditAccount._id, {
        dailyTransactionLimit: Number(limitForm.dailyTransactionLimit),
        dailyTransferLimit: Number(limitForm.dailyTransferLimit)
      })
      setMessage(res.message || 'Account limits updated.')
      setLimitEditAccount(null)
      await loadAll()
    } catch (err) {
      setError(err.message || 'Unable to update account limits.')
    } finally {
      setBusy(false)
    }
  }

  async function handleApplyTxFilters(nextFilters = txFilters) {
    setBusy(true)
    setError('')
    try {
      const txRes = await getTransactions(nextFilters)
      setTransactions(txRes.transactions || [])
      setTxTotalCount(txRes.totalCount ?? (txRes.transactions || []).length)
      setTxSummary(txRes.summary || null)
    } catch (err) {
      setError(err.message || 'Unable to filter transactions.')
    } finally {
      setBusy(false)
    }
  }

  async function handleResetTxFilters() {
    setTxFilters(DEFAULT_STAFF_TX_FILTERS)
    await handleApplyTxFilters(DEFAULT_STAFF_TX_FILTERS)
  }

  async function handleInspectAccountLedger(accountId) {
    const next = { ...DEFAULT_STAFF_TX_FILTERS, accountId }
    setTxFilters(next)
    selectTab('transactions')
    await handleApplyTxFilters(next)
  }

  async function handleViewReceipt(txId) {
    setError('')
    try {
      const res = await getTransactionReceipt(txId)
      setActiveReceipt(res.receipt)
    } catch (err) {
      setError(err.message || 'Unable to load receipt.')
    }
  }

  async function handleDownloadCsv() {
    setBusy(true)
    setError('')
    try {
      const { blob, filename } = await downloadStatementCsv(txFilters)
      triggerBlobDownload(blob, filename)
      setMessage(`Statement downloaded (${filename}).`)
    } catch (err) {
      setError(err.message || 'Unable to download statement.')
    } finally {
      setBusy(false)
    }
  }

  async function handlePreviewStatement() {
    setBusy(true)
    setError('')
    try {
      const res = await getStatementPreview(txFilters)
      setActiveStatement(res.statement)
    } catch (err) {
      setError(err.message || 'Unable to generate statement preview.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="customer-management">
      <div className="customer-heading">
        <div>
          <span className="form-kicker">OPERATIONS CONSOLE</span>
          <h2>Customer Profiles, KYC, Accounts &amp; Ledger</h2>
          <p>Review customer profiles, verify KYC documents, manage bank accounts, and inspect transactions.</p>
        </div>

        <button type="button" className="refresh-btn" onClick={() => loadAll()}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      <div className="customer-tabs">
        <button
          type="button"
          className={activeTab === 'customers' ? 'active' : ''}
          onClick={() => selectTab('customers')}
        >
          <Users size={17} /> Customers &amp; KYC ({customers.length})
        </button>
        <button
          type="button"
          className={activeTab === 'accounts' ? 'active' : ''}
          onClick={() => selectTab('accounts')}
        >
          <CreditCard size={17} /> Bank Accounts ({displayedAccounts.length})
        </button>
        <button
          type="button"
          className={activeTab === 'transactions' ? 'active' : ''}
          onClick={() => selectTab('transactions')}
        >
          <ArrowLeftRight size={17} /> Transactions ({txTotalCount})
        </button>
        <button
          type="button"
          className={activeTab === 'loans' ? 'active' : ''}
          onClick={() => selectTab('loans')}
        >
          <Landmark size={17} /> Loans
        </button>
        <button
          type="button"
          className={activeTab === 'fixed_deposits' ? 'active' : ''}
          onClick={() => selectTab('fixed_deposits')}
        >
          <PiggyBank size={17} /> Fixed Deposits
        </button>
        <button
          type="button"
          className={activeTab === 'reports' ? 'active' : ''}
          onClick={() => selectTab('reports')}
        >
          <BarChart3 size={17} /> Monitoring &amp; Reports
        </button>
      </div>

      {loading ? (
        <div className="customer-loading">Loading banking operations data...</div>
      ) : activeTab === 'customers' ? (
        <div>
          <div className="toolbar-row">
            <form
              className="search-box"
              onSubmit={e => {
                e.preventDefault()
                loadAll()
              }}
            >
              <Search size={16} />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search customer by name or email..."
              />
              <button type="submit" className="secondary-btn">Search</button>
            </form>

            <select
              className="filter-select"
              value={kycFilter}
              onChange={e => setKycFilter(e.target.value)}
            >
              <option value="">All KYC Statuses</option>
              <option value="pending">Pending KYC</option>
              <option value="verified">Verified KYC</option>
              <option value="rejected">Rejected KYC</option>
            </select>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>ID Document</th>
                  <th>KYC Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="empty-cell">No matching customers found.</td>
                  </tr>
                ) : customers.map(({ user, profile }) => {
                  const status = profile?.kycStatus || 'pending'
                  return (
                    <tr key={user.id}>
                      <td>
                        <strong>{user.name}</strong>
                        <div className="cell-sub">{user.email}</div>
                      </td>
                      <td>{profile?.phone || '—'}</td>
                      <td>
                        {profile?.idNumber
                          ? `${profile.idType.replace('_', ' ')} · ${profile.idNumber}`
                          : 'Not submitted'}
                      </td>
                      <td>
                        <span className={`kyc-status status-${status}`}>{status}</span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => handleInspectCustomer(user.id)}
                        >
                          Inspect / Review
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {selectedCustomer && (
            <div className="management-panel detail-drawer">
              <div className="management-panel-heading">
                <div>
                  <h3>{selectedCustomer.user?.name}</h3>
                  <p>{selectedCustomer.user?.email}</p>
                </div>
                <span className={`kyc-status status-${selectedCustomer.profile?.kycStatus || 'pending'}`}>
                  <ShieldCheck size={15} />
                  KYC: {selectedCustomer.profile?.kycStatus || 'pending'}
                </span>
              </div>

              <div className="detail-grid">
                <div>
                  <span className="detail-label">Phone</span>
                  <strong>{selectedCustomer.profile?.phone || 'Not provided'}</strong>
                </div>
                <div>
                  <span className="detail-label">Date of Birth</span>
                  <strong>
                    {selectedCustomer.profile?.dateOfBirth
                      ? new Date(selectedCustomer.profile.dateOfBirth).toLocaleDateString()
                      : 'Not provided'}
                  </strong>
                </div>
                <div>
                  <span className="detail-label">Address</span>
                  <strong>
                    {selectedCustomer.profile?.address?.city
                      ? [
                          selectedCustomer.profile.address.street,
                          selectedCustomer.profile.address.city,
                          selectedCustomer.profile.address.state,
                          selectedCustomer.profile.address.country
                        ].filter(Boolean).join(', ')
                      : 'Not provided'}
                  </strong>
                </div>
                <div>
                  <span className="detail-label">ID Document</span>
                  <strong>
                    {selectedCustomer.profile?.idNumber
                      ? `${selectedCustomer.profile.idType} (${selectedCustomer.profile.idNumber})`
                      : 'Not submitted'}
                  </strong>
                </div>
              </div>

              <div className="kyc-review-box">
                <label>
                  KYC Review Notes
                  <input
                    value={kycNotes}
                    onChange={e => setKycNotes(e.target.value)}
                    placeholder="Optional verification or rejection note..."
                  />
                </label>
                <div className="btn-row">
                  <button
                    type="button"
                    className="primary-btn"
                    disabled={busy || !selectedCustomer.profile?.idNumber}
                    onClick={() => handleKycDecision(selectedCustomer.user.id, 'verified')}
                  >
                    <CheckCircle2 size={16} /> Verify KYC
                  </button>
                  <button
                    type="button"
                    className="danger-btn"
                    disabled={busy || !selectedCustomer.profile?.idNumber}
                    onClick={() => handleKycDecision(selectedCustomer.user.id, 'rejected')}
                  >
                    <XCircle size={16} /> Reject KYC
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : activeTab === 'accounts' ? (
        <div>
          <div className="toolbar-row">
            <select
              className="filter-select"
              value={accountStatusFilter}
              onChange={e => setAccountStatusFilter(e.target.value)}
            >
              <option value="">All Account Statuses</option>
              <option value="pending">Pending Approval</option>
              <option value="active">Active</option>
              <option value="frozen">Frozen</option>
              <option value="closed">Closed</option>
            </select>

            <button
              type="button"
              className="primary-btn"
              onClick={() => setShowOpenForm(v => !v)}
            >
              <Plus size={16} /> {showOpenForm ? 'Cancel' : 'Open Account for Customer'}
            </button>
          </div>

          {showOpenForm && (
            <form className="management-panel account-form" onSubmit={handleOpenAccount}>
              <h3>Open Active Customer Account</h3>
              <div className="management-grid">
                <label>
                  Customer
                  <select
                    value={openForm.customerId}
                    onChange={e => setOpenForm({ ...openForm, customerId: e.target.value })}
                    required
                  >
                    <option value="">Select customer...</option>
                    {customers.map(({ user }) => (
                      <option key={user.id} value={user.id}>
                        {user.name} ({user.email})
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Account Type
                  <select
                    value={openForm.accountType}
                    onChange={e => setOpenForm({ ...openForm, accountType: e.target.value })}
                  >
                    <option value="savings">Savings</option>
                    <option value="checking">Checking</option>
                    <option value="fixed_deposit">Fixed Deposit</option>
                  </select>
                </label>

                <label>
                  Initial Deposit
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={openForm.initialDeposit}
                    onChange={e => setOpenForm({ ...openForm, initialDeposit: e.target.value })}
                    required
                  />
                </label>

                <label>
                  Currency
                  <select
                    value={openForm.currency}
                    onChange={e => setOpenForm({ ...openForm, currency: e.target.value })}
                  >
                    <option value="USD">USD</option>
                    <option value="INR">INR</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                </label>
              </div>
              <button className="primary-btn" type="submit" disabled={busy}>
                {busy ? 'Creating...' : 'Create Active Account'}
              </button>
            </form>
          )}

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Customer</th>
                  <th>Type</th>
                  <th>Balance</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayedAccounts.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="empty-cell">No bank accounts found.</td>
                  </tr>
                ) : displayedAccounts.map(account => (
                  <tr key={account._id}>
                    <td>
                      <strong>{account.accountNumber}</strong>
                      <div className="cell-sub">{account.branchName} · Limits: {account.dailyTransactionLimit ?? 10000}/{account.dailyTransferLimit ?? 5000}</div>
                    </td>
                    <td>
                      <strong>{account.customer?.name || 'Customer'}</strong>
                      <div className="cell-sub">{account.customer?.email}</div>
                    </td>
                    <td className="capitalize">{account.accountType.replace('_', ' ')}</td>
                    <td>
                      <strong>
                        {account.currency} {Number(account.balance).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        })}
                      </strong>
                    </td>
                    <td>
                      <span className={`account-status status-${account.status}`}>{account.status}</span>
                    </td>
                    <td>
                      <div className="btn-row">
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => handleInspectAccountLedger(account._id)}
                        >
                          <FileText size={14} /> Ledger
                        </button>
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => handleOpenLimitsModal(account)}
                        >
                          <SlidersHorizontal size={14} /> Limits
                        </button>
                        {account.status !== 'active' && account.status !== 'closed' && (
                          <button
                            type="button"
                            className="secondary-btn"
                            disabled={busy}
                            onClick={() => handleAccountStatus(account._id, 'active')}
                          >
                            <CheckCircle2 size={14} /> Activate
                          </button>
                        )}
                        {account.status === 'active' && (
                          <button
                            type="button"
                            className="secondary-btn"
                            disabled={busy}
                            onClick={() => handleAccountStatus(account._id, 'frozen')}
                          >
                            <LockKeyhole size={14} /> Freeze
                          </button>
                        )}
                        {account.status !== 'closed' && (
                          <button
                            type="button"
                            className="danger-btn"
                            disabled={busy}
                            onClick={() => handleAccountStatus(account._id, 'closed')}
                          >
                            <Ban size={14} /> Close
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {limitEditAccount && (
            <form className="management-panel detail-drawer" onSubmit={handleSaveLimits}>
              <div className="management-panel-heading">
                <div>
                  <h3>Daily Limits — {limitEditAccount.accountNumber}</h3>
                  <p>{limitEditAccount.customer?.name} ({limitEditAccount.currency})</p>
                </div>
                <button type="button" className="secondary-btn" onClick={() => setLimitEditAccount(null)}>
                  Cancel
                </button>
              </div>
              <div className="management-grid">
                <label>
                  Daily Transaction Limit ({limitEditAccount.currency})
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={limitForm.dailyTransactionLimit}
                    onChange={e => setLimitForm({ ...limitForm, dailyTransactionLimit: e.target.value })}
                    required
                  />
                </label>
                <label>
                  Daily Transfer Limit ({limitEditAccount.currency})
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={limitForm.dailyTransferLimit}
                    onChange={e => setLimitForm({ ...limitForm, dailyTransferLimit: e.target.value })}
                    required
                  />
                </label>
              </div>
              <button type="submit" className="primary-btn" disabled={busy}>
                <SlidersHorizontal size={15} /> {busy ? 'Saving...' : 'Update Limits'}
              </button>
            </form>
          )}
        </div>
      ) : activeTab === 'transactions' ? (
        <div>
          <TransactionFilterBar
            filters={txFilters}
            onChange={setTxFilters}
            onApply={() => handleApplyTxFilters(txFilters)}
            onReset={handleResetTxFilters}
            accounts={accounts}
            summary={txSummary}
            totalCount={txTotalCount}
            onDownloadCsv={handleDownloadCsv}
            onPreviewStatement={handlePreviewStatement}
            busy={busy}
          />

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Reference</th>
                  <th>Account</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Balance After</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="empty-cell">No transactions matched your filters.</td>
                  </tr>
                ) : transactions.map(tx => (
                  <tr key={tx._id}>
                    <td>{new Date(tx.createdAt).toLocaleString()}</td>
                    <td><strong>{tx.referenceId}</strong></td>
                    <td>
                      {tx.account?.accountNumber || '—'}
                      {tx.relatedAccount?.accountNumber && (
                        <div className="cell-sub">
                          {tx.direction === 'debit' ? 'To: ' : 'From: '}{tx.relatedAccount.accountNumber}
                        </div>
                      )}
                    </td>
                    <td className="capitalize">
                      <span className={`tx-badge ${tx.direction === 'credit' ? 'tx-credit' : 'tx-debit'}`}>
                        {tx.direction === 'credit' ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}
                        {tx.type}
                      </span>
                    </td>
                    <td>{tx.description || '—'}</td>
                    <td>
                      <strong className={tx.direction === 'credit' ? 'text-credit' : 'text-debit'}>
                        {tx.direction === 'credit' ? '+' : '-'}{tx.currency} {Number(tx.amount).toFixed(2)}
                      </strong>
                    </td>
                    <td>{tx.currency} {Number(tx.balanceAfter).toFixed(2)}</td>
                    <td>
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => handleViewReceipt(tx._id)}
                      >
                        <FileText size={14} /> Receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'loans' ? (
        <LoansPanel
          role={role}
          accounts={accounts}
          onDataChanged={async () => {
            await loadAll()
            if (onNotifyRefresh) onNotifyRefresh()
          }}
        />
      ) : activeTab === 'fixed_deposits' ? (
        <FixedDepositsPanel
          role={role}
          accounts={accounts}
          onDataChanged={async () => {
            await loadAll()
            if (onNotifyRefresh) onNotifyRefresh()
          }}
        />
      ) : (
        <ReportsAndMonitoringPanel />
      )}

      <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
      <StatementModal
        statement={activeStatement}
        onDownloadCsv={handleDownloadCsv}
        onClose={() => setActiveStatement(null)}
      />
    </section>
  )
}
