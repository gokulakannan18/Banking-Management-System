import { useCallback, useEffect, useState } from 'react'
import { Bell, CheckCheck, Landmark, PiggyBank, ReceiptText, ShieldCheck } from 'lucide-react'
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../api'
import { formatRelativeTime } from '../utils/format'
import { EmptyState } from '../components/ui'

export default function NotificationsPage({ onUnreadChange, notify }) {
  const [items, setItems] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getNotifications({ unreadOnly })
      setItems(res.notifications || [])
      setUnreadCount(res.unreadCount || 0)
      onUnreadChange?.(res.unreadCount || 0)
    } catch (err) {
      notify?.(err.message || 'Failed to load notifications.', 'error')
    } finally {
      setLoading(false)
    }
  }, [unreadOnly, onUnreadChange, notify])

  useEffect(() => {
    load()
  }, [load])

  async function handleRead(id) {
    try {
      await markNotificationRead(id)
      load()
    } catch (err) {
      notify?.(err.message || 'Failed to mark as read.', 'error')
    }
  }

  async function handleReadAll() {
    try {
      await markAllNotificationsRead()
      notify?.('All notifications marked as read.', 'success')
      load()
    } catch (err) {
      notify?.(err.message || 'Failed to update notifications.', 'error')
    }
  }

  const getIcon = (type) => {
    if (type === 'transaction') return { Icon: ReceiptText, bg: '#EBF3FF', color: '#2563EB' }
    if (type === 'loan') return { Icon: Landmark, bg: '#FEF4E2', color: '#D97706' }
    if (type === 'fixed_deposit') return { Icon: PiggyBank, bg: '#E5F7F0', color: '#059669' }
    if (type === 'kyc') return { Icon: ShieldCheck, bg: '#F2ECFF', color: '#7C3AED' }
    return { Icon: Bell, bg: '#DFF5F2', color: '#0D9488' }
  }

  return (
    <div className="sb-card">
      <div className="sb-card-header">
        <div className="sb-card-title">
          <Bell size={19} /> Notifications
          {unreadCount > 0 && <span className="sb-badge sb-badge-pending">{unreadCount} unread</span>}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`sb-btn sb-btn-sm ${unreadOnly ? 'sb-btn-navy' : 'sb-btn-outline'}`}
            onClick={() => setUnreadOnly((v) => !v)}
          >
            Unread Only
          </button>
          <button
            type="button"
            className="sb-btn sb-btn-teal sb-btn-sm"
            disabled={unreadCount === 0}
            onClick={handleReadAll}
          >
            <CheckCheck size={15} /> Mark All Read
          </button>
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><div className="sb-spinner" /></div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={unreadOnly ? 'You are all caught up' : 'No notifications yet'}
          description="Alerts for deposits, transfers, KYC reviews, loans, and fixed deposits will appear here."
        />
      ) : (
        <div className="sb-form-stack" style={{ gap: 10 }}>
          {items.map((n) => {
            const { Icon, bg, color } = getIcon(n.type)
            return (
              <div key={n._id} className={`sb-notif-row ${n.isRead ? '' : 'unread'}`}>
                <span className="sb-report-row-icon" style={{ background: bg, color }}>
                  <Icon size={18} />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
                    <strong style={{ fontSize: 14 }}>{n.title}</strong>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.5 }}>{n.message}</p>
                </div>
                {!n.isRead && (
                  <button type="button" className="sb-btn sb-btn-outline sb-btn-sm" onClick={() => handleRead(n._id)}>
                    Mark read
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
