import { useState, useMemo, useRef, useEffect } from 'react';
import { ACCOUNTS, GST_LABELS, GST_COLORS, CONFIDENCE_LABELS } from '../data/accounts.js';

const GST_OPTIONS = [
  { value: '15', label: '15% GST (Standard Rated)' },
  { value: '0', label: 'Zero-Rated (0%)' },
  { value: 'exempt', label: 'Exempt (no GST number on invoice)' },
  { value: 'no_gst', label: 'No GST (wages, bank fees, IRD taxes, etc.)' },
];

function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function fmtAmt(n) {
  if (isNaN(n)) return '—';
  return new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' }).format(n);
}

// Account picker with search
function AccountPicker({ value, onChange }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef();

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return ACCOUNTS.filter(
      (a) =>
        a.code.includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.type.includes(q)
    ).slice(0, 30);
  }, [query]);

  const selected = ACCOUNTS.find((a) => a.code === value);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="acct-search-wrap" ref={ref}>
      <input
        className="acct-search-input"
        placeholder={selected ? `${selected.code} – ${selected.name}` : 'Search account…'}
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
      />
      {open && (
        <div className="acct-dropdown">
          {filtered.length === 0 && (
            <div className="acct-option" style={{ color: 'var(--gray-400)', cursor: 'default' }}>No accounts found</div>
          )}
          {filtered.map((a) => (
            <div
              key={a.code}
              className={`acct-option ${value === a.code ? 'selected' : ''}`}
              onMouseDown={() => { onChange(a.code, a.name); setOpen(false); setQuery(''); }}
            >
              <span className="acct-option-code">{a.code}</span>
              {a.name}
              <span className="acct-option-type">{a.type}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Inline edit row
function EditRow({ txn, onSave, onCancel }) {
  const [accCode, setAccCode] = useState(txn.confirmedAccountCode || txn.suggestedAccountCode || '');
  const [accName, setAccName] = useState(txn.confirmedAccountName || txn.suggestedAccountName || '');
  const [gst, setGst] = useState(txn.confirmedGst || txn.suggestedGst || '15');

  return (
    <tr className="txn-edit-row">
      <td colSpan={7}>
        <div className="inline-edit">
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--gray-600)' }}>
            {fmtDate(txn.date)} — {txn.description.substring(0, 40)}
          </span>
          <span style={{ fontSize: 12, fontWeight: 700, color: txn.amount >= 0 ? 'var(--teal)' : 'var(--gray-800)' }}>
            {fmtAmt(txn.amount)}
          </span>
          <AccountPicker
            value={accCode}
            onChange={(code, name) => { setAccCode(code); setAccName(name); }}
          />
          <select
            className="form-select"
            value={gst}
            onChange={(e) => setGst(e.target.value)}
            style={{ width: 220 }}
          >
            {GST_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <button
            className="btn btn-teal btn-sm"
            onClick={() => onSave(accCode, accName, gst)}
            disabled={!accCode}
          >
            ✓ Save & Confirm
          </button>
          <button className="btn btn-secondary btn-sm" onClick={onCancel}>Cancel</button>
        </div>
      </td>
    </tr>
  );
}

export default function TransactionReview({
  transactions,
  setTransactions,
  entity,
  onRunAI,
  loadingAI,
  aiProgress,
  aiError,
  setAiError,
  onBack,
  onNext,
}) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [selected, setSelected] = useState(new Set());

  const counts = useMemo(() => ({
    all:       transactions.length,
    imported:  transactions.filter((t) => t.status === 'imported').length,
    pending:   transactions.filter((t) => t.status === 'pending').length,
    confirmed: transactions.filter((t) => t.status === 'confirmed').length,
    excluded:  transactions.filter((t) => t.status === 'excluded').length,
  }), [transactions]);

  const totalConfirmed = useMemo(() =>
    transactions.filter((t) => t.status === 'confirmed').reduce((s, t) => s + (t.amount || 0), 0),
    [transactions]
  );

  const filtered = useMemo(() => {
    let list = transactions;
    if (filter !== 'all') list = list.filter((t) => t.status === filter);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (t) =>
          t.description.toLowerCase().includes(q) ||
          (t.confirmedAccountName || t.suggestedAccountName || '').toLowerCase().includes(q) ||
          String(t.amount).includes(q)
      );
    }
    return list;
  }, [transactions, filter, search]);

  const updateTxn = (id, updates) => {
    setTransactions((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)));
  };

  const confirm = (id) => {
    const t = transactions.find((x) => x.id === id);
    if (!t) return;
    updateTxn(id, {
      status: 'confirmed',
      confirmedAccountCode: t.confirmedAccountCode || t.suggestedAccountCode,
      confirmedAccountName: t.confirmedAccountName || t.suggestedAccountName,
      confirmedGst: t.confirmedGst || t.suggestedGst,
    });
  };

  const confirmEdit = (id, code, name, gst) => {
    updateTxn(id, {
      status: 'confirmed',
      confirmedAccountCode: code,
      confirmedAccountName: name,
      confirmedGst: gst,
    });
    setEditingId(null);
  };

  const exclude = (id) => {
    updateTxn(id, { status: 'excluded' });
    setSelected((prev) => { const n = new Set(prev); n.delete(id); return n; });
  };

  const unexclude = (id) => {
    const t = transactions.find((x) => x.id === id);
    updateTxn(id, { status: t?.suggestedAccountCode ? 'pending' : 'imported' });
  };

  const bulkConfirm = () => {
    setTransactions((prev) =>
      prev.map((t) => {
        if (!selected.has(t.id) || t.status === 'excluded') return t;
        return {
          ...t,
          status: 'confirmed',
          confirmedAccountCode: t.confirmedAccountCode || t.suggestedAccountCode,
          confirmedAccountName: t.confirmedAccountName || t.suggestedAccountName,
          confirmedGst: t.confirmedGst || t.suggestedGst,
        };
      })
    );
    setSelected(new Set());
  };

  const bulkExclude = () => {
    setTransactions((prev) =>
      prev.map((t) => (!selected.has(t.id) ? t : { ...t, status: 'excluded' }))
    );
    setSelected(new Set());
  };

  const confirmAll = () => {
    setTransactions((prev) =>
      prev.map((t) => {
        if (t.status !== 'pending') return t;
        return {
          ...t,
          status: 'confirmed',
          confirmedAccountCode: t.confirmedAccountCode || t.suggestedAccountCode,
          confirmedAccountName: t.confirmedAccountName || t.suggestedAccountName,
          confirmedGst: t.confirmedGst || t.suggestedGst,
        };
      })
    );
  };

  const toggleSelect = (id) => {
    setSelected((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === filtered.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map((t) => t.id)));
    }
  };

  const hasAnalysable = counts.imported + counts.pending > 0;
  const canProceed = counts.confirmed > 0;

  const FILTER_TABS = [
    { key: 'all', label: `All (${counts.all})` },
    { key: 'imported', label: `Not Analysed (${counts.imported})` },
    { key: 'pending', label: `AI Suggested (${counts.pending})` },
    { key: 'confirmed', label: `Confirmed (${counts.confirmed})` },
    { key: 'excluded', label: `Excluded (${counts.excluded})` },
  ];

  return (
    <div>
      {/* Summary stats */}
      <div className="stats-bar">
        <div className="stat-cell">
          <div className="stat-value">{counts.all}</div>
          <div className="stat-label">Total Transactions</div>
        </div>
        <div className="stat-cell pending">
          <div className="stat-value">{counts.pending + counts.imported}</div>
          <div className="stat-label">Needs Review</div>
        </div>
        <div className="stat-cell confirmed">
          <div className="stat-value">{counts.confirmed}</div>
          <div className="stat-label">Confirmed</div>
        </div>
        <div className="stat-cell excluded">
          <div className="stat-value">{counts.excluded}</div>
          <div className="stat-label">Excluded</div>
        </div>
        <div className="stat-cell">
          <div className="stat-value" style={{ fontSize: 15 }}>{fmtAmt(totalConfirmed)}</div>
          <div className="stat-label">Net Confirmed</div>
        </div>
      </div>

      {/* AI banner */}
      {aiError && (
        <div className="ai-banner error">
          <div className="ai-banner-icon">⚠️</div>
          <div className="ai-banner-body">
            <div className="ai-banner-title">AI Analysis Failed</div>
            <div className="ai-banner-sub">{aiError}</div>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => setAiError(null)}>Dismiss</button>
        </div>
      )}

      {loadingAI && (
        <div className="ai-banner">
          <div className="spinner" />
          <div className="ai-banner-body">
            <div className="ai-banner-title">AI is analysing your transactions…</div>
            <div className="ai-banner-sub">
              {aiProgress.total > 0
                ? `Processing ${Math.min(aiProgress.done + 20, aiProgress.total)} of ${aiProgress.total}`
                : 'Please wait a moment'}
            </div>
          </div>
          {aiProgress.total > 0 && (
            <div className="progress-bar-wrap">
              <div
                className="progress-bar-fill"
                style={{ width: `${(aiProgress.done / aiProgress.total) * 100}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* Main card */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Review & Confirm Transactions</div>
            <div className="card-subtitle">
              AI suggests account codes and GST rates — you confirm each one before it's finalised
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {counts.pending > 0 && (
              <button className="btn btn-secondary btn-sm" onClick={confirmAll}>
                ✓ Accept All AI Suggestions ({counts.pending})
              </button>
            )}
            <button
              className="btn btn-teal"
              onClick={onRunAI}
              disabled={loadingAI || !hasAnalysable}
            >
              {loadingAI ? '⏳ Analysing…' : `🤖 Analyse with AI ${hasAnalysable ? `(${counts.imported + counts.pending})` : ''}`}
            </button>
          </div>
        </div>

        {/* Controls */}
        <div className="txn-controls">
          <div className="filter-tabs">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                className={`filter-tab ${filter === tab.key ? `active-${tab.key}` : ''}`}
                onClick={() => setFilter(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="search-input-wrap">
            <span className="search-icon">🔍</span>
            <input
              className="search-input"
              placeholder="Search transactions…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Bulk action bar */}
        {selected.size > 0 && (
          <div className="bulk-bar no-print">
            <span>{selected.size} selected</span>
            <button className="bulk-confirm" onClick={bulkConfirm}>✓ Confirm Selected</button>
            <button className="bulk-exclude" onClick={bulkExclude}>✕ Exclude Selected</button>
            <button
              style={{ background: 'transparent', color: 'rgba(255,255,255,.6)', fontSize: 12 }}
              onClick={() => setSelected(new Set())}
            >
              Clear selection
            </button>
          </div>
        )}

        {/* Table */}
        {filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📋</div>
            <div className="empty-state-title">
              {filter === 'all' ? 'No transactions' : `No ${filter} transactions`}
            </div>
            <div className="empty-state-sub">
              {counts.imported > 0 && filter === 'all'
                ? 'Click "Analyse with AI" to get suggestions for your transactions'
                : 'Try changing the filter above'}
            </div>
          </div>
        ) : (
          <div className="txn-table-wrap">
            <table className="txn-table">
              <thead>
                <tr>
                  <th style={{ width: 36 }}>
                    <input
                      type="checkbox"
                      checked={selected.size > 0 && selected.size === filtered.length}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th>Date</th>
                  <th>Description</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th>Account Suggestion</th>
                  <th>GST</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((txn) => {
                  if (editingId === txn.id) {
                    return (
                      <EditRow
                        key={txn.id}
                        txn={txn}
                        onSave={(code, name, gst) => confirmEdit(txn.id, code, name, gst)}
                        onCancel={() => setEditingId(null)}
                      />
                    );
                  }

                  const displayCode = txn.status === 'confirmed'
                    ? txn.confirmedAccountCode
                    : txn.suggestedAccountCode;
                  const displayName = txn.status === 'confirmed'
                    ? txn.confirmedAccountName
                    : txn.suggestedAccountName;
                  const displayGst = txn.status === 'confirmed'
                    ? txn.confirmedGst
                    : txn.suggestedGst;

                  return (
                    <tr
                      key={txn.id}
                      className={`row-${txn.status}`}
                      onClick={() => toggleSelect(txn.id)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selected.has(txn.id)}
                          onChange={() => toggleSelect(txn.id)}
                        />
                      </td>
                      <td className="txn-date">{fmtDate(txn.date)}</td>
                      <td>
                        <div className="txn-desc" title={txn.description}>
                          {txn.description}
                        </div>
                        {txn.reasoning && txn.status === 'pending' && (
                          <div className="txn-desc-sub" title={txn.reasoning}>
                            💡 {txn.reasoning}
                          </div>
                        )}
                      </td>
                      <td className={`txn-amount ${txn.amount >= 0 ? 'positive' : 'negative'}`}>
                        {fmtAmt(txn.amount)}
                      </td>
                      <td>
                        {displayCode ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            {txn.confidence && txn.status === 'pending' && (
                              <span
                                className={`confidence-dot conf-${txn.confidence}`}
                                title={CONFIDENCE_LABELS[txn.confidence]}
                              />
                            )}
                            {txn.status === 'confirmed' && (
                              <span style={{ color: 'var(--teal)', fontSize: 13 }}>✓</span>
                            )}
                            <span className="account-chip">
                              <span className="code">{displayCode}</span>
                              {displayName}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted text-sm">
                            {txn.status === 'imported' ? '— not analysed —' : '—'}
                          </span>
                        )}
                      </td>
                      <td>
                        {displayGst ? (
                          <span className={`badge ${GST_COLORS[displayGst] || 'badge-gray'}`}>
                            {GST_LABELS[displayGst] || displayGst}
                          </span>
                        ) : (
                          <span className="text-muted text-sm">—</span>
                        )}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="txn-actions">
                          {txn.status === 'pending' && (
                            <>
                              <button
                                className="btn btn-teal btn-icon btn-sm"
                                title="Accept this suggestion"
                                onClick={() => confirm(txn.id)}
                              >✓</button>
                              <button
                                className="btn btn-secondary btn-icon btn-sm"
                                title="Edit account / GST"
                                onClick={() => setEditingId(txn.id)}
                              >✏</button>
                              <button
                                className="btn btn-danger btn-icon btn-sm"
                                title="Exclude this transaction"
                                onClick={() => exclude(txn.id)}
                              >✕</button>
                            </>
                          )}
                          {txn.status === 'imported' && (
                            <>
                              <button
                                className="btn btn-secondary btn-icon btn-sm"
                                title="Manually code this transaction"
                                onClick={() => setEditingId(txn.id)}
                              >✏</button>
                              <button
                                className="btn btn-danger btn-icon btn-sm"
                                title="Exclude"
                                onClick={() => exclude(txn.id)}
                              >✕</button>
                            </>
                          )}
                          {txn.status === 'confirmed' && (
                            <button
                              className="btn btn-ghost btn-sm"
                              onClick={() => setEditingId(txn.id)}
                              title="Edit"
                            >✏ Edit</button>
                          )}
                          {txn.status === 'excluded' && (
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => unexclude(txn.id)}
                            >↩ Restore</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Confidence legend */}
        {counts.pending > 0 && (
          <div style={{ padding: '10px 16px', borderTop: '1px solid var(--gray-100)', display: 'flex', gap: 16, fontSize: 11, color: 'var(--gray-500)' }}>
            <strong>AI Confidence:</strong>
            <span><span className="confidence-dot conf-high" style={{ display: 'inline-block', marginRight: 4 }} />High — accept as-is</span>
            <span><span className="confidence-dot conf-medium" style={{ display: 'inline-block', marginRight: 4 }} />Medium — likely correct, worth a glance</span>
            <span><span className="confidence-dot conf-low" style={{ display: 'inline-block', marginRight: 4 }} />Low — please review carefully</span>
          </div>
        )}

        <div className="action-bar">
          <button className="btn btn-secondary" onClick={onBack}>← Back to Import</button>
          <div style={{ display: 'flex', gap: 10, marginLeft: 'auto' }}>
            {!canProceed && (
              <span className="text-muted text-sm" style={{ alignSelf: 'center' }}>
                Confirm at least one transaction to generate reports
              </span>
            )}
            <button
              className="btn btn-primary btn-lg"
              onClick={onNext}
              disabled={!canProceed}
            >
              Generate Reports ({counts.confirmed} transactions) →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
