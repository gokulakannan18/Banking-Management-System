import { Landmark } from 'lucide-react'

export function Brand({ light = false, stacked = false, size = 'md' }) {
  return (
    <div className={`sb-brand ${light ? 'sb-brand-light' : ''} ${stacked ? 'sb-brand-stacked' : ''} sb-brand-${size}`}>
      <span className="sb-brand-icon" aria-hidden="true">
        <Landmark size={stacked ? 26 : size === 'sm' ? 18 : 21} strokeWidth={2.3} />
      </span>
      <span className="sb-brand-word">
        <span className="sb-brand-secure">Secure</span>
        <span className="sb-brand-bank">Bank</span>
      </span>
    </div>
  )
}
