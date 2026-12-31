import { useEffect, useState } from 'react'
import {
  UserRound, CreditCard, Plus, Save, X, RefreshCw,
  ShieldCheck, MapPin, Building2, ArrowLeftRight,
  ArrowDownLeft, ArrowUpRight, Users, Star, Trash2,
  Pencil, Send, CheckCircle2, FileText, Landmark, PiggyBank
} from 'lucide-react'

import {
  getCustomerProfile,
  updateCustomerProfile,
  getMyAccounts,
  createBankAccount,
  getTransactions,
  depositToAccount,
  withdrawFromAccount,
  transferFunds,
  lookupAccountNumber,
  getBeneficiaries,
  createBeneficiary,
  updateBeneficiary,
  deleteBeneficiary,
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
import { LoansPanel, FixedDepositsPanel } from './BankingProducts'

const DEFAULT_TX_FILTERS = {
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

export default function CustomerManagement({ user, forcedTab, onTabChange, onUserUpdate, onNotifyRefresh }) {
  const [activeTab, setActiveTab] = useState(forcedTab || 'profile')
  const [profile, setProfile] = useState(null)
  const [form, setForm] = useState({})
  const [accounts, setAccounts] = useState([])
  const [beneficiaries, setBeneficiaries] = useState([])
  const [transactions, setTransactions] = useState([])
  const [txTotalCount, setTxTotalCount] = useState(0)
  const [txSummary, setTxSummary] = useState(null)
  const [txFilters, setTxFilters] = useState(DEFAULT_TX_FILTERS)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showAccountForm, setShowAccountForm] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [accountForm, setAccountForm] = useState({
    accountType: 'savings',
    initialDeposit: 0,
    currency: 'USD',
    branchName: 'Main Branch'
  })

  const [txType, setTxType] = useState('deposit')
  const [transferMode, setTransferMode] = useState('beneficiary')
  const [txForm, setTxForm] = useState({
    accountId: '',
    beneficiaryId: '',
    toAccountId: '',
    toAccountNumber: '',
    amount: '',
    description: ''
  })
  const [verifiedRecipient, setVerifiedRecipient] = useState(null)

  const [benSearch, setBenSearch] = useState('')
  const [benForm, setBenForm] = useState({
    nickname: '',
    accountNumber: '',
    bankName: 'Northstar Bank',
    isFavorite: false
  })
  const [benLookup, setBenLookup] = useState(null)
  const [editingBenId, setEditingBenId] = useState(null)
  const [editingNickname, setEditingNickname] = useState('')

  const [activeReceipt, setActiveReceipt] = useState(null)
  const [activeStatement, setActiveStatement] = useState(null)

  useEffect(() => {
    if (forcedTab) setActiveTab(forcedTab)
  }, [forcedTab])

  function selectTab(tab) {
    setActiveTab(tab)
    if (onTabChange) onTabChange(tab)
  }

  async function loadTransactionsOnly(filters = txFilters) {
    const txData = await getTransactions(filters)
    setTransactions(txData.transactions || [])
    setTxTotalCount(txData.totalCount ?? (txData.transactions || []).length)
    setTxSummary(txData.summary || null)
  }

  async function loadData(filters = txFilters) {
    setLoading(true)
    setError('')

    try {
      const [profileData, accountData, txData, benData] = await Promise.all([
        getCustomerProfile(),
        getMyAccounts(),
        getTransactions(filters),
        getBeneficiaries()
      ])

      setProfile(profileData.profile || {})
      setForm({
        name: profileData.user?.name || '',
        phone: profileData.profile?.phone || '',
        dateOfBirth: profileData.profile?.dateOfBirth
          ? profileData.profile.dateOfBirth.slice(0, 10)
          : '',
        address: {
          street: profileData.profile?.address?.street || '',
          city: profileData.profile?.address?.city || '',
          state: profileData.profile?.address?.state || '',
          postalCode: profileData.profile?.address?.postalCode || '',
          country: profileData.profile?.address?.country || ''
        },
        idType: profileData.profile?.idType || 'national_id',
        idNumber: profileData.profile?.idNumber || ''
      })

      const loadedAccounts = accountData.accounts || []
      setAccounts(loadedAccounts)
      setBeneficiaries(benData.beneficiaries || [])
      setTransactions(txData.transactions || [])
      setTxTotalCount(txData.totalCount ?? (txData.transactions || []).length)
      setTxSummary(txData.summary || null)

      const firstActive = loadedAccounts.find(a => a.status === 'active')
      if (firstActive && !loadedAccounts.some(a => a._id === txForm.accountId && a.status === 'active')) {
        setTxForm(prev => ({ ...prev, accountId: firstActive._id }))
      } else if (!firstActive && txForm.accountId) {
        setTxForm(prev => ({ ...prev, accountId: '' }))
      }
    } catch (err) {
      setError(err.message || 'Unable to load customer information.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  function updateField(field, value) {
    setForm(previous => ({ ...previous, [field]: value }))
  }

  function updateAddress(field, value) {
    setForm(previous => ({
      ...previous,
      address: { ...previous.address, [field]: value }
    }))
  }

  async function handleSaveProfile(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      const result = await updateCustomerProfile(form)

      setProfile(result.profile || {})
      setForm(previous => ({
        ...previous,
        name: result.user?.name || previous.name
      }))

      if (result.user) {
        localStorage.setItem('banking_user', JSON.stringify(result.user))
        if (onUserUpdate) onUserUpdate(result.user)
      }

      setMessage(result.message || 'Profile updated successfully.')
      if (onNotifyRefresh) onNotifyRefresh()
    } catch (err) {
      setError(err.message || 'Unable to save profile.')
    } finally {
      setSaving(false)
    }
  }

  async function handleCreateAccount(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      const result = await createBankAccount({
        ...accountForm,
        initialDeposit: Number(accountForm.initialDeposit)
      })

      setMessage(result.message || 'Account application submitted.')
      setShowAccountForm(false)

      setAccountForm({
        accountType: 'savings',
        initialDeposit: 0,
        currency: 'USD',
        branchName: 'Main Branch'
      })

      await loadData()
      if (onNotifyRefresh) onNotifyRefresh()
    } catch (err) {
      setError(err.message || 'Unable to create account.')
    } finally {
      setSaving(false)
    }
  }

  async function handleVerifyRecipient(rawNumber, target) {
    setError('')
    try {
      const res = await lookupAccountNumber(rawNumber)
      if (target === 'beneficiary') {
        setBenLookup(res.account)
      } else {
        setVerifiedRecipient(res.account)
      }
    } catch (err) {
      if (target === 'beneficiary') setBenLookup(null)
      else setVerifiedRecipient(null)
      setError(err.message || 'Unable to verify account number.')
    }
  }

  async function handleAddBeneficiary(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      const res = await createBeneficiary(benForm)
      setMessage(res.message || 'Beneficiary added.')
      setBenForm({ nickname: '', accountNumber: '', bankName: 'Northstar Bank', isFavorite: false })
      setBenLookup(null)
      const benData = await getBeneficiaries()
      setBeneficiaries(benData.beneficiaries || [])
    } catch (err) {
      setError(err.message || 'Unable to add beneficiary.')
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleFavorite(ben) {
    setError('')
    try {
      await updateBeneficiary(ben._id, { isFavorite: !ben.isFavorite })
      const benData = await getBeneficiaries()
      setBeneficiaries(benData.beneficiaries || [])
    } catch (err) {
      setError(err.message || 'Unable to update beneficiary.')
    }
  }

  async function handleSaveNickname(benId) {
    setSaving(true)
    setError('')
    try {
      const res = await updateBeneficiary(benId, { nickname: editingNickname })
      setMessage(res.message || 'Beneficiary updated.')
      setEditingBenId(null)
      setEditingNickname('')
      const benData = await getBeneficiaries()
      setBeneficiaries(benData.beneficiaries || [])
    } catch (err) {
      setError(err.message || 'Unable to update nickname.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteBeneficiary(benId) {
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const res = await deleteBeneficiary(benId)
      setMessage(res.message || 'Beneficiary removed.')
      const benData = await getBeneficiaries()
      setBeneficiaries(benData.beneficiaries || [])
    } catch (err) {
      setError(err.message || 'Unable to delete beneficiary.')
    } finally {
      setSaving(false)
    }
  }

  function handleStartTransferToBeneficiary(ben) {
    setTxType('transfer')
    setTransferMode('beneficiary')
    setTxForm(prev => ({
      ...prev,
      beneficiaryId: ben._id,
      toAccountNumber: '',
      toAccountId: '',
      description: prev.description || `Transfer to ${ben.nickname}`
    }))
    selectTab('transactions')
  }

  async function handleTransactionSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      const amount = Number(txForm.amount)
      let result
      if (txType === 'deposit') {
        result = await depositToAccount({
          accountId: txForm.accountId,
          amount,
          description: txForm.description || 'Cash deposit'
        })
      } else if (txType === 'withdraw') {
        result = await withdrawFromAccount({
          accountId: txForm.accountId,
          amount,
          description: txForm.description || 'Cash withdrawal'
        })
      } else {
        const transferPayload = {
          fromAccountId: txForm.accountId,
          amount,
          description: txForm.description || 'Fund transfer'
        }
        if (transferMode === 'beneficiary') {
          transferPayload.beneficiaryId = txForm.beneficiaryId
        } else if (transferMode === 'own') {
          transferPayload.toAccountId = txForm.toAccountId
        } else {
          transferPayload.toAccountNumber = txForm.toAccountNumber
        }
        result = await transferFunds(transferPayload)
      }

      setMessage(result.message || 'Transaction completed.')
      setTxForm(prev => ({ ...prev, toAccountNumber: '', toAccountId: '', beneficiaryId: '', amount: '', description: '' }))
      setVerifiedRecipient(null)
      await loadData()
      if (onNotifyRefresh) onNotifyRefresh()
    } catch (err) {
      setError(err.message || 'Transaction failed.')
    } finally {
      setSaving(false)
    }
  }

  async function handleApplyTxFilters(nextFilters = txFilters) {
    setSaving(true)
    setError('')
    try {
      await loadTransactionsOnly(nextFilters)
    } catch (err) {
      setError(err.message || 'Unable to filter transactions.')
    } finally {
      setSaving(false)
    }
  }

  async function handleResetTxFilters() {
    setTxFilters(DEFAULT_TX_FILTERS)
    await handleApplyTxFilters(DEFAULT_TX_FILTERS)
  }

  async function handleViewReceipt(txId) {
    setError('')
    try {
      const res = await getTransactionReceipt(txId)
      setActiveReceipt(res.receipt)
    } catch (err) {
      setError(err.message || 'Unable to load transaction receipt.')
    }
  }

  async function handleDownloadCsv() {
    setSaving(true)
    setError('')
    try {
      const { blob, filename } = await downloadStatementCsv(txFilters)
      triggerBlobDownload(blob, filename)
      setMessage(`Statement downloaded (${filename}).`)
    } catch (err) {
      setError(err.message || 'Unable to download statement.')
    } finally {
      setSaving(false)
    }
  }

  async function handlePreviewStatement() {
    setSaving(true)
    setError('')
    try {
      const res = await getStatementPreview(txFilters)
      setActiveStatement(res.statement)
    } catch (err) {
      setError(err.message || 'Unable to generate statement preview.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="customer-loading">Loading customer information...</div>
  }

  const kycStatus = profile?.kycStatus || 'pending'
  const activeAccounts = accounts.filter(a => a.status === 'active')
  const otherOwnActiveAccounts = activeAccounts.filter(a => a._id !== txForm.accountId)
  const filteredBeneficiaries = beneficiaries.filter(ben => {
    const q = benSearch.trim().toLowerCase()
    if (!q) return true
    return (
      ben.nickname?.toLowerCase().includes(q) ||
      ben.recipientName?.toLowerCase().includes(q) ||
      ben.accountNumber?.toLowerCase().includes(q)
    )
  })

  return (
    <section className="customer-management">
      <div className="customer-heading">
        <div>
          <span className="form-kicker">CUSTOMER SERVICES</span>
          <h2>Profile, Accounts &amp; Payments</h2>
          <p>Manage your profile, bank accounts, beneficiaries, transfers, and downloadable statements.</p>
        </div>

        <button type="button" className="refresh-btn" onClick={() => loadData()}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      <div className="customer-tabs">
        <button
          type="button"
          className={activeTab === 'profile' ? 'active' : ''}
          onClick={() => selectTab('profile')}
        >
          <UserRound size={17} /> My Profile
        </button>

        <button
          type="button"
          className={activeTab === 'accounts' ? 'active' : ''}
          onClick={() => selectTab('accounts')}
        >
          <CreditCard size={17} /> My Accounts ({accounts.length})
        </button>

        <button
          type="button"
          className={activeTab === 'beneficiaries' ? 'active' : ''}
          onClick={() => selectTab('beneficiaries')}
        >
          <Users size={17} /> Beneficiaries ({beneficiaries.length})
        </button>

        <button
          type="button"
          className={activeTab === 'transactions' ? 'active' : ''}
          onClick={() => selectTab('transactions')}
        >
          <ArrowLeftRight size={17} /> Balance &amp; Transactions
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
      </div>

      {activeTab === 'profile' && (
        <form className="management-panel" onSubmit={handleSaveProfile}>
          <div className="management-panel-heading">
            <div>
              <h3>Personal Information</h3>
              <p>Keep your customer details up to date.</p>
            </div>

            <span className={`kyc-status status-${kycStatus}`}>
              <ShieldCheck size={15} />
              KYC: {kycStatus}
            </span>
          </div>

          <div className="management-grid">
            <label>
              Full Name
              <input
                value={form.name || ''}
                onChange={e => updateField('name', e.target.value)}
                required
                minLength={2}
              />
            </label>

            <label>
              Email Address
              <input value={user?.email || ''} disabled />
            </label>

            <label>
              Phone Number
              <input
                value={form.phone || ''}
                onChange={e => updateField('phone', e.target.value)}
                placeholder="Enter phone number"
              />
            </label>

            <label>
              Date of Birth
              <input
                type="date"
                value={form.dateOfBirth || ''}
                onChange={e => updateField('dateOfBirth', e.target.value)}
              />
            </label>
          </div>

          <div className="management-subheading">
            <MapPin size={18} />
            <h3>Address Information</h3>
          </div>

          <div className="management-grid">
            {[
              ['street', 'Street'],
              ['city', 'City'],
              ['state', 'State'],
              ['postalCode', 'Postal Code'],
              ['country', 'Country']
            ].map(([field, label]) => (
              <label key={field}>
                {label}
                <input
                  value={form.address?.[field] || ''}
                  onChange={e => updateAddress(field, e.target.value)}
                  placeholder={`Enter ${label.toLowerCase()}`}
                />
              </label>
            ))}
          </div>

          <div className="management-subheading">
            <ShieldCheck size={18} />
            <h3>Identity Information</h3>
          </div>

          <div className="management-grid">
            <label>
              ID Type
              <select
                value={form.idType || 'national_id'}
                onChange={e => updateField('idType', e.target.value)}
              >
                <option value="national_id">National ID</option>
                <option value="passport">Passport</option>
                <option value="driving_license">Driving License</option>
                <option value="tax_id">Tax ID</option>
              </select>
            </label>

            <label>
              ID Number
              <input
                value={form.idNumber || ''}
                onChange={e => updateField('idNumber', e.target.value)}
                placeholder="Enter ID number"
              />
            </label>
          </div>

          {profile?.kycNotes && (
            <p className="kyc-notes">
              KYC review note: {profile.kycNotes}
            </p>
          )}

          <div className="management-actions">
            <button className="primary-btn" type="submit" disabled={saving}>
              <Save size={16} />
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'accounts' && (
        <div className="accounts-section">
          <div className="accounts-heading">
            <div>
              <h3>Your Bank Accounts</h3>
              <p>View your accounts and track their approval status.</p>
            </div>

            <button
              type="button"
              className="primary-btn"
              onClick={() => setShowAccountForm(value => !value)}
            >
              {showAccountForm ? <X size={16} /> : <Plus size={16} />}
              {showAccountForm ? 'Cancel' : 'Apply for Account'}
            </button>
          </div>

          {showAccountForm && (
            <form className="management-panel account-form" onSubmit={handleCreateAccount}>
              <h3>New Account Application</h3>

              <div className="management-grid">
                <label>
                  Account Type
                  <select
                    value={accountForm.accountType}
                    onChange={e => setAccountForm({
                      ...accountForm,
                      accountType: e.target.value
                    })}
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
                    value={accountForm.initialDeposit}
                    onChange={e => setAccountForm({
                      ...accountForm,
                      initialDeposit: e.target.value
                    })}
                    required
                  />
                </label>

                <label>
                  Currency
                  <select
                    value={accountForm.currency}
                    onChange={e => setAccountForm({
                      ...accountForm,
                      currency: e.target.value
                    })}
                  >
                    <option value="USD">USD</option>
                    <option value="INR">INR</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                </label>

                <label>
                  Branch Name
                  <input
                    value={accountForm.branchName}
                    onChange={e => setAccountForm({
                      ...accountForm,
                      branchName: e.target.value
                    })}
                  />
                </label>
              </div>

              <button className="primary-btn" type="submit" disabled={saving}>
                {saving ? 'Submitting...' : 'Submit Application'}
              </button>
            </form>
          )}

          {accounts.length === 0 ? (
            <div className="empty-accounts">
              <CreditCard size={35} />
              <h3>No bank accounts yet</h3>
              <p>Apply for your first bank account to get started.</p>
            </div>
          ) : (
            <div className="account-list">
              {accounts.map(account => (
                <article className="bank-account-card" key={account._id}>
                  <div className="bank-account-top">
                    <span className="account-icon">
                      <Building2 size={20} />
                    </span>
                    <span className={`account-status status-${account.status}`}>
                      {account.status}
                    </span>
                  </div>

                  <span className="account-type">
                    {account.accountType.replace('_', ' ')}
                  </span>

                  <h3>{account.accountNumber}</h3>

                  <div className="account-balance">
                    {account.currency} {Number(account.balance).toLocaleString(
                      undefined,
                      { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                    )}
                  </div>

                  <div className="account-limits">
                    Daily limit: {account.currency} {Number(account.dailyTransactionLimit ?? 10000).toLocaleString()} · Transfer limit: {account.currency} {Number(account.dailyTransferLimit ?? 5000).toLocaleString()}
                  </div>

                  <div className="account-card-footer">
                    <span>{account.branchName || 'Main Branch'}</span>
                    <span>
                      {account.createdAt
                        ? new Date(account.createdAt).toLocaleDateString()
                        : ''}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'beneficiaries' && (
        <div>
          <form className="management-panel account-form" onSubmit={handleAddBeneficiary}>
            <div className="management-panel-heading">
              <div>
                <h3>Add Beneficiary</h3>
                <p>Save trusted Northstar accounts for fast, error-free fund transfers.</p>
              </div>
            </div>

            <div className="management-grid">
              <label>
                Nickname
                <input
                  value={benForm.nickname}
                  onChange={e => setBenForm({ ...benForm, nickname: e.target.value })}
                  placeholder="e.g. Mom Savings, Rent"
                  minLength={2}
                  required
                />
              </label>

              <label>
                Destination Account Number
                <div className="inline-input-action">
                  <input
                    value={benForm.accountNumber}
                    onChange={e => {
                      setBenForm({ ...benForm, accountNumber: e.target.value })
                      setBenLookup(null)
                    }}
                    placeholder="e.g. NS1234567890"
                    required
                  />
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => handleVerifyRecipient(benForm.accountNumber, 'beneficiary')}
                  >
                    Verify
                  </button>
                </div>
              </label>

              <label>
                Bank Name
                <input
                  value={benForm.bankName}
                  onChange={e => setBenForm({ ...benForm, bankName: e.target.value })}
                />
              </label>

              <label className="checkbox-label">
                <span>Priority</span>
                <div className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={benForm.isFavorite}
                    onChange={e => setBenForm({ ...benForm, isFavorite: e.target.checked })}
                  />
                  <span>Mark as favorite beneficiary</span>
                </div>
              </label>
            </div>

            {benLookup && (
              <div className="alert success" style={{ marginBottom: 14 }}>
                <CheckCircle2 size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Verified: <strong>{benLookup.holderName}</strong> · {benLookup.accountNumber} ({benLookup.accountType}, {benLookup.currency})
              </div>
            )}

            <button type="submit" className="primary-btn" disabled={saving}>
              <Plus size={16} /> {saving ? 'Saving...' : 'Save Beneficiary'}
            </button>
          </form>

          <div className="toolbar-row">
            <div className="search-box">
              <Users size={16} />
              <input
                value={benSearch}
                onChange={e => setBenSearch(e.target.value)}
                placeholder="Filter saved beneficiaries by nickname, name, or account number..."
              />
            </div>
          </div>

          {filteredBeneficiaries.length === 0 ? (
            <div className="empty-accounts">
              <Users size={35} />
              <h3>No saved beneficiaries</h3>
              <p>Add a recipient account above to transfer funds in one click.</p>
            </div>
          ) : (
            <div className="beneficiary-grid">
              {filteredBeneficiaries.map(ben => (
                <article className="beneficiary-card" key={ben._id}>
                  <div className="beneficiary-card-top">
                    <div>
                      {editingBenId === ben._id ? (
                        <div className="btn-row">
                          <input
                            className="filter-select"
                            value={editingNickname}
                            onChange={e => setEditingNickname(e.target.value)}
                          />
                          <button type="button" className="primary-btn" onClick={() => handleSaveNickname(ben._id)}>
                            Save
                          </button>
                          <button type="button" className="secondary-btn" onClick={() => setEditingBenId(null)}>
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <h4>{ben.nickname}</h4>
                          <span className="cell-sub">{ben.recipientName} · {ben.bankName}</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      className={`icon-btn star-btn ${ben.isFavorite ? 'starred' : ''}`}
                      title={ben.isFavorite ? 'Remove favorite' : 'Mark favorite'}
                      onClick={() => handleToggleFavorite(ben)}
                    >
                      <Star size={17} fill={ben.isFavorite ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  <div className="beneficiary-meta">
                    <strong>{ben.accountNumber}</strong>
                    <span className="role-chip capitalize">{(ben.accountType || 'account').replace('_', ' ')} · {ben.currency}</span>
                  </div>

                  <div className="btn-row">
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={() => handleStartTransferToBeneficiary(ben)}
                    >
                      <Send size={14} /> Send Money
                    </button>
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => {
                        setEditingBenId(ben._id)
                        setEditingNickname(ben.nickname)
                      }}
                    >
                      <Pencil size={14} /> Rename
                    </button>
                    <button
                      type="button"
                      className="danger-btn"
                      disabled={saving}
                      onClick={() => handleDeleteBeneficiary(ben._id)}
                    >
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'transactions' && (
        <div>
          {activeAccounts.length === 0 ? (
            <div className="empty-accounts">
              <ArrowLeftRight size={35} />
              <h3>No active accounts for transactions</h3>
              <p>Apply for an account and wait for Bank Staff approval to deposit, withdraw, or transfer funds.</p>
            </div>
          ) : (
            <form className="management-panel account-form" onSubmit={handleTransactionSubmit}>
              <div className="management-panel-heading">
                <div>
                  <h3>Move Funds</h3>
                  <p>Deposit, withdraw, or transfer between your accounts, beneficiaries, or any active account.</p>
                </div>
                <div className="btn-row">
                  {['deposit', 'withdraw', 'transfer'].map(mode => (
                    <button
                      key={mode}
                      type="button"
                      className={txType === mode ? 'primary-btn' : 'secondary-btn'}
                      onClick={() => setTxType(mode)}
                    >
                      {mode.charAt(0).toUpperCase() + mode.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              {txType === 'transfer' && (
                <div className="btn-row" style={{ marginBottom: 14 }}>
                  <button
                    type="button"
                    className={transferMode === 'beneficiary' ? 'primary-btn' : 'secondary-btn'}
                    onClick={() => setTransferMode('beneficiary')}
                  >
                    Saved Beneficiary
                  </button>
                  <button
                    type="button"
                    className={transferMode === 'own' ? 'primary-btn' : 'secondary-btn'}
                    onClick={() => setTransferMode('own')}
                  >
                    My Other Account
                  </button>
                  <button
                    type="button"
                    className={transferMode === 'manual' ? 'primary-btn' : 'secondary-btn'}
                    onClick={() => setTransferMode('manual')}
                  >
                    Account Number
                  </button>
                </div>
              )}

              <div className="management-grid">
                <label>
                  {txType === 'transfer' ? 'From Account' : 'Account'}
                  <select
                    value={txForm.accountId}
                    onChange={e => setTxForm({ ...txForm, accountId: e.target.value })}
                    required
                  >
                    <option value="">Select active account...</option>
                    {activeAccounts.map(acc => (
                      <option key={acc._id} value={acc._id}>
                        {acc.accountNumber} ({acc.accountType}) — {acc.currency} {Number(acc.balance).toFixed(2)}
                      </option>
                    ))}
                  </select>
                </label>

                {txType === 'transfer' && transferMode === 'beneficiary' && (
                  <label>
                    Select Beneficiary
                    <select
                      value={txForm.beneficiaryId}
                      onChange={e => setTxForm({ ...txForm, beneficiaryId: e.target.value })}
                      required
                    >
                      <option value="">Choose saved beneficiary...</option>
                      {beneficiaries.map(ben => (
                        <option key={ben._id} value={ben._id}>
                          {ben.isFavorite ? '★ ' : ''}{ben.nickname} — {ben.accountNumber} ({ben.recipientName}, {ben.currency})
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {txType === 'transfer' && transferMode === 'own' && (
                  <label>
                    To My Account
                    <select
                      value={txForm.toAccountId}
                      onChange={e => setTxForm({ ...txForm, toAccountId: e.target.value })}
                      required
                    >
                      <option value="">Select destination account...</option>
                      {otherOwnActiveAccounts.map(acc => (
                        <option key={acc._id} value={acc._id}>
                          {acc.accountNumber} ({acc.accountType}) — {acc.currency} {Number(acc.balance).toFixed(2)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {txType === 'transfer' && transferMode === 'manual' && (
                  <label>
                    Destination Account Number
                    <div className="inline-input-action">
                      <input
                        value={txForm.toAccountNumber}
                        onChange={e => {
                          setTxForm({ ...txForm, toAccountNumber: e.target.value })
                          setVerifiedRecipient(null)
                        }}
                        placeholder="e.g. NS1234567890"
                        required
                      />
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => handleVerifyRecipient(txForm.toAccountNumber, 'transfer')}
                      >
                        Verify
                      </button>
                    </div>
                  </label>
                )}

                <label>
                  Amount
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={txForm.amount}
                    onChange={e => setTxForm({ ...txForm, amount: e.target.value })}
                    placeholder="0.00"
                    required
                  />
                </label>

                <label>
                  Description
                  <input
                    value={txForm.description}
                    onChange={e => setTxForm({ ...txForm, description: e.target.value })}
                    placeholder="Optional note"
                  />
                </label>
              </div>

              {txType === 'transfer' && transferMode === 'manual' && verifiedRecipient && (
                <div className="alert success" style={{ marginBottom: 14 }}>
                  Recipient verified: <strong>{verifiedRecipient.holderName}</strong> · {verifiedRecipient.accountNumber} ({verifiedRecipient.accountType}, {verifiedRecipient.currency})
                </div>
              )}

              <button className="primary-btn" type="submit" disabled={saving}>
                {saving ? 'Processing...' : `Submit ${txType}`}
              </button>
            </form>
          )}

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
            busy={saving}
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
      )}

      {activeTab === 'loans' && (
        <LoansPanel
          role="customer"
          accounts={accounts}
          onDataChanged={async () => {
            await loadData()
            if (onNotifyRefresh) onNotifyRefresh()
          }}
        />
      )}

      {activeTab === 'fixed_deposits' && (
        <FixedDepositsPanel
          role="customer"
          accounts={accounts}
          onDataChanged={async () => {
            await loadData()
            if (onNotifyRefresh) onNotifyRefresh()
          }}
        />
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
