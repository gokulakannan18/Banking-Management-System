import { useMemo } from 'react'
import { formatCompactCurrency } from '../utils/format'

function buildSmoothPath(points) {
  if (!points.length) return ''
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`
  let d = `M ${points[0].x} ${points[0].y}`
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i]
    const p1 = points[i + 1]
    const cx = (p0.x + p1.x) / 2
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`
  }
  return d
}

export default function TransactionSummaryChart({ dailyBreakdown = [], currency = 'USD' }) {
  const chartData = useMemo(() => {
    const byDay = new Map()
    for (const row of dailyBreakdown) {
      const day = row._id?.day
      const type = row._id?.type
      if (!day || !type) continue
      if (!byDay.has(day)) {
        byDay.set(day, { day, deposit: 0, withdrawal: 0, transfer: 0 })
      }
      const entry = byDay.get(day)
      if (type === 'deposit') entry.deposit += Number(row.totalAmount) || 0
      if (type === 'withdrawal') entry.withdrawal += Number(row.totalAmount) || 0
      if (type === 'transfer') entry.transfer += Number(row.totalAmount) || 0
    }

    const sorted = Array.from(byDay.values())
      .sort((a, b) => a.day.localeCompare(b.day))
      .slice(-7)

    if (sorted.length === 0) {
      return []
    }

    if (sorted.length === 1) {
      return [{ day: 'Prev', deposit: 0, withdrawal: 0, transfer: 0 }, ...sorted]
    }

    return sorted
  }, [dailyBreakdown])

  if (chartData.length === 0) {
    return (
      <div style={{ padding: '44px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13.5 }}>
        No daily transaction activity yet. Once deposits, withdrawals, or transfers occur, the chart will populate automatically.
      </div>
    )
  }

  const width = 560
  const height = 220
  const padL = 56
  const padR = 16
  const padT = 18
  const padB = 34
  const plotW = width - padL - padR
  const plotH = height - padT - padB

  const maxVal = Math.max(
    100,
    ...chartData.flatMap((d) => [d.deposit, d.withdrawal, d.transfer])
  )
  const yMax = maxVal * 1.15

  const xAt = (idx) =>
    chartData.length === 1 ? padL + plotW / 2 : padL + (idx / (chartData.length - 1)) * plotW
  const yAt = (val) => padT + plotH - (val / yMax) * plotH

  const series = [
    { key: 'deposit', label: 'Deposits', stroke: '#0FA396', fill: 'rgba(15, 163, 150, 0.16)' },
    { key: 'withdrawal', label: 'Withdrawals', stroke: '#2563EB', fill: 'rgba(37, 99, 235, 0.12)' },
    { key: 'transfer', label: 'Transfers', stroke: '#7C3AED', fill: 'rgba(124, 58, 237, 0.10)' }
  ]

  const ticks = [0, 0.25, 0.5, 0.75, 1]

  return (
    <div style={{ width: '100%' }}>
      <div className="sb-chart-legend" style={{ marginBottom: 12, justifyContent: 'flex-end' }}>
        {series.map((s) => (
          <span key={s.key}>
            <span className="sb-legend-dot" style={{ background: s.stroke }} />
            {s.label}
          </span>
        ))}
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Transaction summary trend chart">
        {ticks.map((t) => {
          const y = padT + plotH * (1 - t)
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#E6EFF5" strokeWidth="1" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10.5" fill="#7C92A3">
                {formatCompactCurrency(yMax * t, currency)}
              </text>
            </g>
          )
        })}

        {series.map((s) => {
          const pts = chartData.map((d, i) => ({ x: xAt(i), y: yAt(d[s.key]) }))
          const linePath = buildSmoothPath(pts)
          const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${padT + plotH} L ${pts[0].x} ${padT + plotH} Z`
          return (
            <g key={s.key}>
              <path d={areaPath} fill={s.fill} />
              <path d={linePath} fill="none" stroke={s.stroke} strokeWidth="2.5" strokeLinecap="round" />
              {pts.map((p, idx) => (
                <circle key={idx} cx={p.x} cy={p.y} r="3.5" fill="#FFFFFF" stroke={s.stroke} strokeWidth="2" />
              ))}
            </g>
          )
        })}

        {chartData.map((d, i) => (
          <text key={d.day + i} x={xAt(i)} y={height - 10} textAnchor="middle" fontSize="10.5" fill="#647B8D">
            {d.day === 'Prev' ? 'Prev' : d.day.slice(5)}
          </text>
        ))}
      </svg>
    </div>
  )
}
