import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'

export function ToastStack({ toasts, onDismiss }) {
  if (!toasts.length) return null
  return (
    <div className="sb-toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => {
        const Icon = t.type === 'error' ? AlertCircle : t.type === 'info' ? Info : CheckCircle2
        return (
          <div key={t.id} className={`sb-toast sb-toast-${t.type || 'success'}`}>
            <Icon size={18} />
            <span>{t.message}</span>
            <button type="button" onClick={() => onDismiss(t.id)} aria-label="Dismiss notification">
              <X size={14} />
            </button>
          </div>
        )
      })}
    </div>
  )
}

export function Modal({ open, title, subtitle, onClose, children, wide = false }) {
  if (!open) return null
  return (
    <div className="sb-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`sb-modal ${wide ? 'sb-modal-wide' : ''}`} role="dialog" aria-modal="true">
        <div className="sb-modal-head">
          <div>
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="sb-icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>
        <div className="sb-modal-body">{children}</div>
      </div>
    </div>
  )
}

export function StatusBadge({ status }) {
  const value = String(status || '').toLowerCase()
  const labelMap = {
    closed_early: 'Closed Early',
    bank_staff: 'Bank Staff'
  }
  const label = labelMap[value] || value.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())
  return <span className={`sb-badge sb-badge-${value}`}>{label || '—'}</span>
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="sb-empty">
      {Icon && (
        <div className="sb-empty-icon">
          <Icon size={26} />
        </div>
      )}
      <h4>{title}</h4>
      {description && <p>{description}</p>}
      {action}
    </div>
  )
}
