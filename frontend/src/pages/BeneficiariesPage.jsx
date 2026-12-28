import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Pencil, Plus, Search, Send, Star, Trash2, Users } from 'lucide-react'
import {
  createBeneficiary,
  deleteBeneficiary,
  getAllCustomers,
  getBeneficiaries,
  updateBeneficiary
} from '../api'
import { EmptyState, Modal } from '../components/ui'

export default function BeneficiariesPage({ user, notify }) {
  const isStaff = user?.role === 'bank_staff' || user?.role === 'admin'
  const [list, setList] = useState([])
  const [customers, setCustomers] = useState([])
  const [search, setSearch] = useState('')
  const [favOnly, setFavOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  const [form, setForm] = useState({
    nickname: '',
    accountNumber: '',
    bankName: 'SecureBank',
    isFavorite: false,
    customerId: ''
  })

  const loadList = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getBeneficiaries({ search, favorite: favOnly })
      setList(res.beneficiaries || [])
    } catch (err) {
      notify?.(err.message || 'Failed to load beneficiaries.', 'error')
    } finally {
      setLoading(false)
    }
  }, [search, favOnly, notify])

  useEffect(() => {
    loadList()
  }, [loadList])

  useEffect(() => {
    if (!isStaff) return
    getAllCustomers().then((res) => setCustomers(res.customers || [])).catch(() => {})
  }, [isStaff])

  function openAdd() {
    setEditing(null)
    setForm({ nickname: '', accountNumber: '', bankName: 'SecureBank', isFavorite: false, customerId: '' })
    setModalOpen(true)
  }

  function openEdit(item) {
    setEditing(item)
    setForm({
      nickname: item.nickname,
      accountNumber: item.accountNumber,
      bankName: item.bankName || 'SecureBank',
      isFavorite: Boolean(item.isFavorite),
      customerId: item.owner || ''
    })
    setModalOpen(true)
  }

  async function handleSave(e) {
    e.preventDefault()
    setBusy(true)
    try {
      if (editing) {
        const res = await updateBeneficiary(editing._id, {
          nickname: form.nickname,
          accountNumber: form.accountNumber,
          bankName: form.bankName,
          isFavorite: form.isFavorite
        })
        notify?.(res.message || 'Beneficiary updated.', 'success')
      } else {
        const payload = {
          nickname: form.nickname,
          accountNumber: form.accountNumber,
          bankName: form.bankName,
          isFavorite: form.isFavorite
        }
        if (isStaff && form.customerId) payload.customerId = form.customerId
        const res = await createBeneficiary(payload)
        notify?.(res.message || 'Beneficiary added.', 'success')
      }
      setModalOpen(false)
      loadList()
    } catch (err) {
      notify?.(err.message || 'Failed to save beneficiary.', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function toggleFavorite(item) {
    try {
      await updateBeneficiary(item._id, { isFavorite: !item.isFavorite })
      loadList()
    } catch (err) {
      notify?.(err.message || 'Could not update favorite status.', 'error')
    }
  }

  async function handleDelete(item) {
    if (!window.confirm(`Remove beneficiary "${item.nickname}"?`)) return
    try {
      const res = await deleteBeneficiary(item._id)
      notify?.(res.message || 'Beneficiary removed.', 'success')
      loadList()
    } catch (err) {
      notify?.(err.message || 'Failed to remove beneficiary.', 'error')
    }
  }

  return (
    <div className="sb-card">
      <div className="sb-card-header">
        <div className="sb-card-title"><Users size={19} /> Saved Beneficiaries</div>
        <button type="button" className="sb-btn sb-btn-teal sb-btn-sm" onClick={openAdd}>
          <Plus size={15} /> Add Beneficiary
        </button>
      </div>

      <div className="sb-table-toolbar">
        <div className="sb-search-box">
          <div className="sb-input-wrap">
            <span className="sb-input-icon"><Search size={16} /></span>
            <input
              type="text"
              className="sb-input has-left"
              style={{ height: 40 }}
              placeholder="Search nickname, recipient or account number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <button
          type="button"
          className={`sb-btn sb-btn-sm ${favOnly ? 'sb-btn-navy' : 'sb-btn-outline'}`}
          onClick={() => setFavOnly((v) => !v)}
        >
          <Star size={14} fill={favOnly ? '#FBBF24' : 'none'} color={favOnly ? '#FBBF24' : 'currentColor'} />
          Favorites Only
        </button>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><div className="sb-spinner" /></div>
      ) : list.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No beneficiaries saved"
          description="Save frequent recipients to send transfers in seconds without re-typing account numbers."
          action={<button type="button" className="sb-btn sb-btn-teal sb-btn-sm" onClick={openAdd}><Plus size={15} /> Add First Beneficiary</button>}
        />
      ) : (
        <div className="sb-grid-accounts">
          {list.map((b) => (
            <div className="sb-account-card" key={b._id}>
              <div className="sb-account-card-top">
                <div>
                  <strong style={{ fontSize: 15.5, color: 'var(--navy-900)' }}>{b.nickname}</strong>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>{b.recipientName}</div>
                </div>
                <button
                  type="button"
                  className="sb-icon-btn"
                  onClick={() => toggleFavorite(b)}
                  aria-label="Toggle favorite"
                >
                  <Star size={15} fill={b.isFavorite ? '#F59E0B' : 'none'} color={b.isFavorite ? '#F59E0B' : 'currentColor'} />
                </button>
              </div>
              <div className="sb-receipt-box" style={{ padding: 12 }}>
                <div className="sb-receipt-row">
                  <span>Account</span>
                  <strong className="tabular">{b.accountNumber}</strong>
                </div>
                <div className="sb-receipt-row">
                  <span>Bank</span>
                  <strong>{b.bankName || 'SecureBank'}</strong>
                </div>
                <div className="sb-receipt-row">
                  <span>Type</span>
                  <strong style={{ textTransform: 'capitalize' }}>{b.accountType?.replace('_', ' ')} ({b.currency})</strong>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="sb-btn sb-btn-teal sb-btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => navigate(`/transfer?beneficiaryId=${b._id}`)}
                >
                  <Send size={13} /> Send
                </button>
                <button type="button" className="sb-btn sb-btn-outline sb-btn-sm" onClick={() => openEdit(b)}>
                  <Pencil size={13} />
                </button>
                <button type="button" className="sb-btn sb-btn-danger sb-btn-sm" onClick={() => handleDelete(b)}>
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Beneficiary' : 'Add New Beneficiary'}
        subtitle="Only active bank accounts can be added as beneficiaries"
        onClose={() => setModalOpen(false)}
      >
        <form className="sb-form-stack" onSubmit={handleSave}>
          {!editing && isStaff && (
            <div className="sb-field">
              <label className="sb-label">Customer Owner</label>
              <select
                className="sb-select"
                value={form.customerId}
                onChange={(e) => setForm({ ...form, customerId: e.target.value })}
                required
              >
                <option value="">Select customer...</option>
                {customers.map((c) => (
                  <option key={c.user._id || c.user.id} value={c.user._id || c.user.id}>
                    {c.user.name} ({c.user.email})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="sb-field">
            <label className="sb-label">Nickname</label>
            <input
              type="text"
              className="sb-input"
              placeholder="e.g. Priya Rent"
              value={form.nickname}
              onChange={(e) => setForm({ ...form, nickname: e.target.value })}
              required
            />
          </div>
          <div className="sb-field">
            <label className="sb-label">Account Number</label>
            <input
              type="text"
              className="sb-input"
              placeholder="e.g. NS1234567890"
              value={form.accountNumber}
              onChange={(e) => setForm({ ...form, accountNumber: e.target.value.toUpperCase() })}
              required
            />
          </div>
          <div className="sb-field">
            <label className="sb-label">Bank Name</label>
            <input
              type="text"
              className="sb-input"
              value={form.bankName}
              onChange={(e) => setForm({ ...form, bankName: e.target.value })}
            />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.isFavorite}
              onChange={(e) => setForm({ ...form, isFavorite: e.target.checked })}
            />
            Pin to favorites
          </label>
          <button type="submit" className="sb-btn sb-btn-navy sb-btn-full" disabled={busy}>
            {busy ? 'Saving...' : editing ? 'Save Changes' : 'Add Beneficiary'}
          </button>
        </form>
      </Modal>
    </div>
  )
}
