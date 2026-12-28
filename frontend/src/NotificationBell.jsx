import { useEffect, useState } from 'react'
import { Bell, Check, CheckCheck, Mail, X } from 'lucide-react'
import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead
} from './api'

export default function NotificationBell({ refreshKey = 0 }) {
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function loadNotifications() {
    try {
      const res = await getNotifications()
      setNotifications(res.notifications || [])
      setUnreadCount(res.unreadCount || 0)
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to load notifications.')
    }
  }

  useEffect(() => {
    loadNotifications()
  }, [refreshKey])

  async function handleToggle() {
    const next = !open
    setOpen(next)
    if (next) {
      await loadNotifications()
    }
  }

  async function handleMarkRead(id) {
    setBusy(true)
    try {
      await markNotificationRead(id)
      await loadNotifications()
    } catch (err) {
      setError(err.message || 'Unable to update notification.')
    } finally {
      setBusy(false)
    }
  }

  async function handleMarkAllRead() {
    setBusy(true)
    try {
      await markAllNotificationsRead()
      await loadNotifications()
    } catch (err) {
      setError(err.message || 'Unable to mark notifications as read.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="notification-wrap">
      <button
        type="button"
        className="icon-btn notification-btn"
        aria-label="Notifications"
        onClick={handleToggle}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="notif-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            className="notif-backdrop"
            aria-label="Close notifications"
            onClick={() => setOpen(false)}
          />
          <div className="notif-drawer" role="dialog" aria-label="Notifications">
            <div className="notif-header">
              <div>
                <strong>Notifications</strong>
                <span>{unreadCount} unread</span>
              </div>
              <div className="btn-row">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="secondary-btn"
                    disabled={busy}
                    onClick={handleMarkAllRead}
                  >
                    <CheckCheck size={14} /> Mark all
                  </button>
                )}
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Close"
                  onClick={() => setOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {error && <div className="alert error">{error}</div>}

            <div className="notif-list">
              {notifications.length === 0 ? (
                <div className="notif-empty">No notifications yet.</div>
              ) : notifications.map(item => (
                <div
                  key={item._id}
                  className={`notif-item ${item.isRead ? 'read' : 'unread'}`}
                >
                  <div className="notif-item-top">
                    <span className="role-chip">{item.type.replace('_', ' ')}</span>
                    {item.emailSent && (
                      <span className="email-pill"><Mail size={11} /> Emailed</span>
                    )}
                  </div>
                  <strong>{item.title}</strong>
                  <p>{item.message}</p>
                  <div className="notif-item-footer">
                    <span>{new Date(item.createdAt).toLocaleString()}</span>
                    {!item.isRead && (
                      <button
                        type="button"
                        className="secondary-btn"
                        disabled={busy}
                        onClick={() => handleMarkRead(item._id)}
                      >
                        <Check size={12} /> Read
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
