import {
  Download, FileSpreadsheet, FileText, Printer, Search, RotateCcw, X
} from 'lucide-react'

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function openPrintableHtml(title, bodyHtml) {
  const win = window.open('', '_blank', 'width=880,height=720')
  if (!win) {
    window.print()
    return
  }
  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #182b3b; margin: 32px; }
    h1, h2, h3 { margin: 0 0 8px; }
    .meta { color: #5f6e79; font-size: 13px; margin-bottom: 18px; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin: 18px 0; }
    .box { border: 1px solid #dbe3ea; border-radius: 8px; padding: 12px; background: #fafcfe; }
    .label { font-size: 11px; text-transform: uppercase; color: #6c7a86; display: block; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 12px; }
    th, td { border-bottom: 1px solid #e5ebf0; padding: 9px 8px; text-align: left; }
    th { background: #f3f7fa; text-transform: uppercase; font-size: 11px; color: #566573; }
    .credit { color: #16834a; font-weight: 700; }
    .debit { color: #c03939; font-weight: 700; }
  </style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`)
  win.document.close()
  win.focus()
  win.print()
}

function buildReceiptHtml(receipt) {
  return `
    <h1>Northstar Banking — Transaction Receipt</h1>
    <div class="meta">Receipt #: ${escapeHtml(receipt.receiptNumber)} &middot; Generated ${escapeHtml(new Date(receipt.institution?.generatedAt || Date.now()).toLocaleString())}</div>
    <div class="grid">
      <div class="box"><span class="label">Reference ID</span><strong>${escapeHtml(receipt.referenceId)}</strong></div>
      <div class="box"><span class="label">Status</span><strong style="text-transform:capitalize">${escapeHtml(receipt.status)}</strong></div>
      <div class="box"><span class="label">Transaction Type</span><strong style="text-transform:capitalize">${escapeHtml(receipt.type)} (${escapeHtml(receipt.direction)})</strong></div>
      <div class="box"><span class="label">Date &amp; Time</span><strong>${escapeHtml(new Date(receipt.timestamp).toLocaleString())}</strong></div>
      <div class="box"><span class="label">Amount</span><strong class="${receipt.direction === 'credit' ? 'credit' : 'debit'}">${receipt.direction === 'credit' ? '+' : '-'}${escapeHtml(receipt.currency)} ${Number(receipt.amount).toFixed(2)}</strong></div>
      <div class="box"><span class="label">Balance After</span><strong>${escapeHtml(receipt.currency)} ${Number(receipt.balanceAfter).toFixed(2)}</strong></div>
      <div class="box"><span class="label">Account</span><strong>${escapeHtml(receipt.account?.accountNumber)} (${escapeHtml(receipt.account?.accountType)})</strong><div>${escapeHtml(receipt.account?.holderName)} &middot; ${escapeHtml(receipt.account?.branchName)}</div></div>
      ${receipt.counterparty ? `<div class="box"><span class="label">Counterparty Account</span><strong>${escapeHtml(receipt.counterparty.accountNumber)} (${escapeHtml(receipt.counterparty.accountType)})</strong><div>${escapeHtml(receipt.counterparty.holderName)}</div></div>` : ''}
      <div class="box"><span class="label">Description</span><strong>${escapeHtml(receipt.description || '—')}</strong></div>
      <div class="box"><span class="label">Processed By</span><strong>${escapeHtml(receipt.performedBy?.name || 'System')} (${escapeHtml(receipt.performedBy?.role || '')})</strong></div>
    </div>
  `
}

function buildStatementHtml(statement) {
  const rows = (statement.transactions || []).map(tx => `
    <tr>
      <td>${escapeHtml(new Date(tx.createdAt).toLocaleString())}</td>
      <td>${escapeHtml(tx.referenceId)}</td>
      <td>${escapeHtml(tx.account?.accountNumber || statement.account?.accountNumber || '—')}</td>
      <td style="text-transform:capitalize">${escapeHtml(tx.type)}</td>
      <td>${escapeHtml(tx.description || '—')}</td>
      <td class="${tx.direction === 'credit' ? 'credit' : 'debit'}">${tx.direction === 'credit' ? '+' : '-'}${escapeHtml(tx.currency)} ${Number(tx.amount).toFixed(2)}</td>
      <td>${escapeHtml(tx.currency)} ${Number(tx.balanceAfter).toFixed(2)}</td>
    </tr>
  `).join('')

  return `
    <h1>Northstar Banking — Account Statement</h1>
    <div class="meta">Generated ${escapeHtml(new Date(statement.generatedAt).toLocaleString())}${statement.period?.startDate || statement.period?.endDate ? ` &middot; Period: ${escapeHtml(statement.period.startDate || 'Start')} to ${escapeHtml(statement.period.endDate || 'Present')}` : ''}</div>
    ${statement.account ? `
      <div class="grid">
        <div class="box"><span class="label">Account Holder</span><strong>${escapeHtml(statement.account.holderName)}</strong><div>${escapeHtml(statement.account.holderEmail)}</div></div>
        <div class="box"><span class="label">Account</span><strong>${escapeHtml(statement.account.accountNumber)} (${escapeHtml(statement.account.accountType)})</strong><div>${escapeHtml(statement.account.branchName)} &middot; Current Balance: ${escapeHtml(statement.account.currency)} ${Number(statement.account.currentBalance).toFixed(2)}</div></div>
      </div>
    ` : ''}
    <div class="grid">
      <div class="box"><span class="label">Total Credits</span><strong class="credit">+${Number(statement.summary?.totalCredits || 0).toFixed(2)}</strong></div>
      <div class="box"><span class="label">Total Debits</span><strong class="debit">-${Number(statement.summary?.totalDebits || 0).toFixed(2)}</strong></div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Date</th>
          <th>Reference</th>
          <th>Account</th>
          <th>Type</th>
          <th>Description</th>
          <th>Amount</th>
          <th>Balance After</th>
        </tr>
      </thead>
      <tbody>
        ${rows || '<tr><td colspan="7">No transactions matched this statement period.</td></tr>'}
      </tbody>
    </table>
  `
}

export function TransactionFilterBar({
  filters,
  onChange,
  onApply,
  onReset,
  accounts = [],
  summary,
  totalCount = 0,
  onDownloadCsv,
  onPreviewStatement,
  busy = false
}) {
  return (
    <div className="management-panel filter-panel">
      <div className="management-panel-heading">
        <div>
          <h3>Search, Filter &amp; Statements</h3>
          <p>Filter transactions by reference, account, date, type, or amount and export statements.</p>
        </div>
        <div className="btn-row">
          <button type="button" className="secondary-btn" disabled={busy} onClick={onPreviewStatement}>
            <FileText size={15} /> View Statement
          </button>
          <button type="button" className="primary-btn" disabled={busy} onClick={onDownloadCsv}>
            <FileSpreadsheet size={15} /> Download CSV
          </button>
        </div>
      </div>

      <form
        className="filter-grid"
        onSubmit={e => {
          e.preventDefault()
          onApply()
        }}
      >
        <label className="filter-wide">
          Search
          <div className="search-box">
            <Search size={15} />
            <input
              value={filters.search}
              onChange={e => onChange({ ...filters, search: e.target.value })}
              placeholder="Reference ID, note, or account number..."
            />
          </div>
        </label>

        {accounts.length > 0 && (
          <label>
            Account
            <select
              className="filter-select"
              value={filters.accountId}
              onChange={e => onChange({ ...filters, accountId: e.target.value })}
            >
              <option value="">All Accounts</option>
              {accounts.map(acc => (
                <option key={acc._id} value={acc._id}>
                  {acc.accountNumber} ({acc.accountType})
                </option>
              ))}
            </select>
          </label>
        )}

        <label>
          Type
          <select
            className="filter-select"
            value={filters.type}
            onChange={e => onChange({ ...filters, type: e.target.value })}
          >
            <option value="">All Types</option>
            <option value="deposit">Deposit</option>
            <option value="withdrawal">Withdrawal</option>
            <option value="transfer">Transfer</option>
          </select>
        </label>

        <label>
          Direction
          <select
            className="filter-select"
            value={filters.direction}
            onChange={e => onChange({ ...filters, direction: e.target.value })}
          >
            <option value="">All Directions</option>
            <option value="credit">Credit (+)</option>
            <option value="debit">Debit (-)</option>
          </select>
        </label>

        <label>
          From Date
          <input
            type="date"
            className="filter-select"
            value={filters.startDate}
            onChange={e => onChange({ ...filters, startDate: e.target.value })}
          />
        </label>

        <label>
          To Date
          <input
            type="date"
            className="filter-select"
            value={filters.endDate}
            onChange={e => onChange({ ...filters, endDate: e.target.value })}
          />
        </label>

        <label>
          Min Amount
          <input
            type="number"
            min="0"
            step="0.01"
            className="filter-select"
            value={filters.minAmount}
            onChange={e => onChange({ ...filters, minAmount: e.target.value })}
            placeholder="0.00"
          />
        </label>

        <label>
          Max Amount
          <input
            type="number"
            min="0"
            step="0.01"
            className="filter-select"
            value={filters.maxAmount}
            onChange={e => onChange({ ...filters, maxAmount: e.target.value })}
            placeholder="Any"
          />
        </label>

        <label>
          Sort By
          <select
            className="filter-select"
            value={filters.sort}
            onChange={e => onChange({ ...filters, sort: e.target.value })}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="amount_desc">Highest amount</option>
            <option value="amount_asc">Lowest amount</option>
          </select>
        </label>

        <div className="filter-actions">
          <button type="submit" className="primary-btn" disabled={busy}>
            <Search size={14} /> Apply Filters
          </button>
          <button type="button" className="secondary-btn" disabled={busy} onClick={onReset}>
            <RotateCcw size={14} /> Reset
          </button>
        </div>
      </form>

      {summary && (
        <div className="summary-strip">
          <div className="summary-pill">
            <span>Matching Records</span>
            <strong>{totalCount}</strong>
          </div>
          <div className="summary-pill">
            <span>Total Credits</span>
            <strong className="text-credit">+{Number(summary.totalCredits || 0).toFixed(2)}</strong>
          </div>
          <div className="summary-pill">
            <span>Total Debits</span>
            <strong className="text-debit">-{Number(summary.totalDebits || 0).toFixed(2)}</strong>
          </div>
          <div className="summary-pill">
            <span>Net Flow</span>
            <strong>{Number(summary.netAmount || 0) >= 0 ? '+' : ''}{Number(summary.netAmount || 0).toFixed(2)}</strong>
          </div>
        </div>
      )}
    </div>
  )
}

export function ReceiptModal({ receipt, onClose }) {
  if (!receipt) return null

  function handleDownloadHtml() {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(receipt.receiptNumber)}</title><style>body{font-family:Arial,sans-serif;margin:32px;color:#182b3b}.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin-top:16px}.box{border:1px solid #dbe3ea;border-radius:8px;padding:12px}.label{font-size:11px;color:#6c7a86;display:block;margin-bottom:4px}.credit{color:#16834a}.debit{color:#c03939}</style></head><body>${buildReceiptHtml(receipt)}</body></html>`
    triggerBlobDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), `${receipt.receiptNumber}.html`)
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="management-panel-heading">
          <div>
            <span className="form-kicker">OFFICIAL TRANSACTION RECEIPT</span>
            <h3>{receipt.receiptNumber}</h3>
            <p>{new Date(receipt.timestamp).toLocaleString()}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close receipt">
            <X size={18} />
          </button>
        </div>

        <div className="detail-grid">
          <div>
            <span className="detail-label">Reference ID</span>
            <strong>{receipt.referenceId}</strong>
          </div>
          <div>
            <span className="detail-label">Status</span>
            <span className="account-status status-active">{receipt.status}</span>
          </div>
          <div>
            <span className="detail-label">Type &amp; Direction</span>
            <strong className="capitalize">{receipt.type} ({receipt.direction})</strong>
          </div>
          <div>
            <span className="detail-label">Amount</span>
            <strong className={receipt.direction === 'credit' ? 'text-credit' : 'text-debit'}>
              {receipt.direction === 'credit' ? '+' : '-'}{receipt.currency} {Number(receipt.amount).toFixed(2)}
            </strong>
          </div>
          <div>
            <span className="detail-label">Account</span>
            <strong>{receipt.account?.accountNumber} ({receipt.account?.accountType})</strong>
            <div className="cell-sub">{receipt.account?.holderName} · {receipt.account?.branchName}</div>
          </div>
          <div>
            <span className="detail-label">Balance After</span>
            <strong>{receipt.currency} {Number(receipt.balanceAfter).toFixed(2)}</strong>
          </div>
          {receipt.counterparty && (
            <div>
              <span className="detail-label">Counterparty Account</span>
              <strong>{receipt.counterparty.accountNumber} ({receipt.counterparty.accountType})</strong>
              <div className="cell-sub">{receipt.counterparty.holderName}</div>
            </div>
          )}
          <div>
            <span className="detail-label">Description</span>
            <strong>{receipt.description || '—'}</strong>
          </div>
          <div>
            <span className="detail-label">Processed By</span>
            <strong>{receipt.performedBy?.name || 'System'}</strong>
          </div>
        </div>

        <div className="btn-row">
          <button type="button" className="primary-btn" onClick={() => openPrintableHtml(receipt.receiptNumber, buildReceiptHtml(receipt))}>
            <Printer size={15} /> Print / Save PDF
          </button>
          <button type="button" className="secondary-btn" onClick={handleDownloadHtml}>
            <Download size={15} /> Download Receipt
          </button>
          <button type="button" className="secondary-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

export function StatementModal({ statement, onDownloadCsv, onClose }) {
  if (!statement) return null

  function handleDownloadHtml() {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Northstar Account Statement</title><style>body{font-family:Arial,sans-serif;margin:32px;color:#182b3b}.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin:16px 0}.box{border:1px solid #dbe3ea;border-radius:8px;padding:12px}.label{font-size:11px;color:#6c7a86;display:block;margin-bottom:4px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border-bottom:1px solid #e5ebf0;padding:8px;text-align:left}th{background:#f3f7fa}.credit{color:#16834a;font-weight:700}.debit{color:#c03939;font-weight:700}</style></head><body>${buildStatementHtml(statement)}</body></html>`
    const acct = statement.account?.accountNumber || 'all-accounts'
    triggerBlobDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), `statement-${acct}-${new Date().toISOString().slice(0, 10)}.html`)
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card modal-wide">
        <div className="management-panel-heading">
          <div>
            <span className="form-kicker">ACCOUNT STATEMENT</span>
            <h3>{statement.account ? `${statement.account.accountNumber} (${statement.account.accountType})` : 'Filtered Transactions Statement'}</h3>
            <p>
              Generated {new Date(statement.generatedAt).toLocaleString()}
              {statement.period?.startDate || statement.period?.endDate
                ? ` · Period: ${statement.period.startDate || 'Start'} to ${statement.period.endDate || 'Present'}`
                : ''}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close statement">
            <X size={18} />
          </button>
        </div>

        <div className="summary-strip" style={{ marginBottom: 16 }}>
          {statement.account && (
            <div className="summary-pill">
              <span>Current Balance</span>
              <strong>{statement.account.currency} {Number(statement.account.currentBalance).toFixed(2)}</strong>
            </div>
          )}
          <div className="summary-pill">
            <span>Transactions</span>
            <strong>{statement.summary?.transactionCount || 0}</strong>
          </div>
          <div className="summary-pill">
            <span>Total Credits</span>
            <strong className="text-credit">+{Number(statement.summary?.totalCredits || 0).toFixed(2)}</strong>
          </div>
          <div className="summary-pill">
            <span>Total Debits</span>
            <strong className="text-debit">-{Number(statement.summary?.totalDebits || 0).toFixed(2)}</strong>
          </div>
        </div>

        <div className="table-wrap" style={{ maxHeight: 340, overflowY: 'auto', marginBottom: 18 }}>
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
              </tr>
            </thead>
            <tbody>
              {(statement.transactions || []).length === 0 ? (
                <tr><td colSpan="7" className="empty-cell">No transactions in this statement.</td></tr>
              ) : statement.transactions.map(tx => (
                <tr key={tx._id}>
                  <td>{new Date(tx.createdAt).toLocaleString()}</td>
                  <td><strong>{tx.referenceId}</strong></td>
                  <td>{tx.account?.accountNumber || statement.account?.accountNumber || '—'}</td>
                  <td className="capitalize">{tx.type}</td>
                  <td>{tx.description || '—'}</td>
                  <td>
                    <strong className={tx.direction === 'credit' ? 'text-credit' : 'text-debit'}>
                      {tx.direction === 'credit' ? '+' : '-'}{tx.currency} {Number(tx.amount).toFixed(2)}
                    </strong>
                  </td>
                  <td>{tx.currency} {Number(tx.balanceAfter).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="btn-row">
          <button type="button" className="primary-btn" onClick={onDownloadCsv}>
            <FileSpreadsheet size={15} /> Download CSV
          </button>
          <button type="button" className="secondary-btn" onClick={handleDownloadHtml}>
            <Download size={15} /> Download HTML
          </button>
          <button type="button" className="secondary-btn" onClick={() => openPrintableHtml('Account Statement', buildStatementHtml(statement))}>
            <Printer size={15} /> Print / Save PDF
          </button>
          <button type="button" className="secondary-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
