import { useCallback, useEffect, useState } from 'react'
import { Check, Search, ShieldCheck, Users, X } from 'lucide-react'
import { getAllCustomers, getCustomerDetails, updateCustomerKyc } from '../api'
import { formatCurrency } from '../utils/format'
import { EmptyState, Modal, StatusBadge } from '../components/ui'

export default function CustomersPage({ notify }) {
  const [customers, setCustomers] = useState([])
  const [search, setSearch] = useState('')
  const [kycFilter, setKycFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [kycNotes, setKycNotes] = useState('')
  const [busy, setBusy] = useState(false)

  const loadCustomers = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getAllCustomers({ search, kycStatus: kycFilter })
      setCustomers(res.customers || [])
    } catch (err) {
      notify?.(err.message || 'Failed to load customers.', 'error')
    } finally {
      setLoading(false)
    }
  }, [search, kycFilter, notify])

  useEffect(() => {
    loadCustomers()
  }, [loadCustomers])

  async function inspectCustomer(customerId) {
    try {
      const res = await getCustomerDetails(customerId)
      setSelected(res)
      setKycNotes(res.profile?.kycNotes || '')
    } catch (err) {
      notify?.(err.message || 'Failed to load customer details.', 'error')
    }
  }

  async function handleKycDecision(status) {
    if (!selected) return
    const id = selected.user._id || selected.user.id
    setBusy(true)
    try {
      const res = await updateCustomerKyc(id, status, kycNotes)
      notify?.(res.message || `KYC marked ${status}.`, 'success')
      setSelected(null)
      loadCustomers()
    } catch (err) {
      notify?.(err.message || 'Failed to update KYC.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="sb-card">
      <div className="sb-card-header">
        <div className="sb-card-title"><Users size={19} /> Customers &amp; KYC Verification</div>
      </div>

      <div className="sb-table-toolbar">
        <div className="sb-search-box">
          <div className="sb-input-wrap">
            <span className="sb-input-icon"><Search size={16} /></span>
            <input
              type="text"
              className="sb-input has-left"
              style={{ height: 40 }}
              placeholder="Search customer by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <select
          className="sb-select"
          style={{ width: 170, height: 40 }}
          value={kycFilter}
          onChange={(e) => setKycFilter(e.target.value)}
        >
          <option value="">All KYC Statuses</option>
          <option value="pending">Pending</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><div className="sb-spinner" /></div>
      ) : customers.length === 0 ? (
        <EmptyState icon={Users} title="No customers found" description="Try adjusting your search or KYC filter." />
      ) : (
        <div className="sb-table-wrap">
          <table className="sb-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>ID Document</th>
                <th>KYC Status</th>
                <th>Account Status</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((item) => {
                const id = item.user._id || item.user.id
                return (
                  <tr key={id}>
                    <td>
                      <strong>{item.user.name}</strong>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{item.user.email}</div>
                    </td>
                    <td>{item.profile?.phone || '—'}</td>
                    <td>
                      {item.profile?.idNumber
                        ? `${item.profile.idType?.replace('_', ' ')} · ${item.profile.idNumber}`
                        : 'Not submitted'}
                    </td>
                    <td><StatusBadge status={item.profile?.kycStatus || 'pending'} /></td>
                    <td><StatusBadge status={item.user.isActive === false ? 'inactive' : 'active'} /></td>
                    <td style={{ textAlign: 'right' }}>
                      <button type="button" className="sb-btn sb-btn-outline sb-btn-sm" onClick={() => inspectCustomer(id)}>
                        <ShieldCheck size={14} /> Review
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        title={selected?.user?.name || 'Customer Details'}
        subtitle={selected?.user?.email}
        onClose={() => setSelected(null)}
        wide
      >
        {selected && (
          <div className="sb-form-stack">
            <div className="sb-receipt-box">
              <div className="sb-receipt-row"><span>KYC Status</span><StatusBadge status={selected.profile?.kycStatus || 'pending'} /></div>
              <div className="sb-receipt-row"><span>Phone</span><strong>{selected.profile?.phone || '—'}</strong></div>
              <div className="sb-receipt-row"><span>ID Type</span><strong style={{ textTransform: 'capitalize' }}>{selected.profile?.idType?.replace('_', ' ') || '—'}</strong></div>
              <div className="sb-receipt-row"><span>ID Number</span><strong>{selected.profile?.idNumber || 'Not provided'}</strong></div>
              <div className="sb-receipt-row"><span>Linked Accounts</span><strong>{selected.accounts?.length || 0}</strong></div>
            </div>

            {selected.accounts?.length > 0 && (
              <div className="sb-table-wrap">
                <table className="sb-table">
                  <thead><tr><th>Account</th><th>Type</th><th>Balance</th><th>Status</th></tr></thead>
                  <tbody>
                    {selected.accounts.map((acc) => (
                      <tr key={acc._id}>
                        <td className="tabular"><strong>{acc.accountNumber}</strong></td>
                        <td style={{ textTransform: 'capitalize' }}>{acc.accountType}</td>
                        <td className="tabular">{formatCurrency(acc.balance, acc.currency)}</td>
                        <td><StatusBadge status={acc.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="sb-field">
              <label className="sb-label">KYC Review Notes</label>
              <textarea
                className="sb-textarea"
                placeholder="Notes for verification or rejection reason..."
                value={kycNotes}
                onChange={(e) => setKycNotes(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="sb-btn sb-btn-danger" style={{ flex: 1 }} disabled={busy} onClick={() => handleKycDecision('rejected')}>
                <X size={16} /> Reject KYC
              </button>
              <button type="button" className="sb-btn sb-btn-teal" style={{ flex: 1 }} disabled={busy} onClick={() => handleKycDecision('verified')}>
                <Check size={16} /> Verify KYC
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
