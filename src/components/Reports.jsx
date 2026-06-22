import { useState, useMemo } from 'react';
import { ACCOUNTS } from '../data/accounts.js';

// ─── Helpers ────────────────────────────────────────────────────────────────

function fmtAmt(n, showSign = false) {
  if (isNaN(n) || n === null || n === undefined) return '—';
  const formatted = new Intl.NumberFormat('en-NZ', {
    style: 'currency',
    currency: 'NZD',
    minimumFractionDigits: 2,
  }).format(Math.abs(n));
  if (showSign && n < 0) return `(${formatted})`;
  return formatted;
}

function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

// GST fraction: 3/23 = 15/115 (extracts GST from GST-inclusive amount)
const GST_FRACTION = 3 / 23;

function extractGst(gstIncl) {
  return gstIncl * GST_FRACTION;
}

// Get distinct months from transactions
function getMonths(txns) {
  const months = new Set(txns.map((t) => t.date?.substring(0, 7)).filter(Boolean));
  return [...months].sort();
}

// Get distinct GST periods based on filing frequency
function getGstPeriods(txns, frequency) {
  const months = getMonths(txns);
  if (months.length === 0) return [];
  const periods = [];
  const step = frequency === 'monthly' ? 1 : frequency === '2monthly' ? 2 : 6;

  let i = 0;
  while (i < months.length) {
    const start = months[i];
    const endIdx = Math.min(i + step - 1, months.length - 1);
    const end = months[endIdx];
    // Get last day of end month
    const [y, m] = end.split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    periods.push({
      label: `${fmtShortDate(start + '-01')} – ${fmtShortDate(`${end}-${String(lastDay).padStart(2, '0')}`)}`,
      from: start + '-01',
      to: `${end}-${String(lastDay).padStart(2, '0')}`,
    });
    i += step;
  }
  return periods;
}

function fmtShortDate(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' });
}

function filterByPeriod(txns, from, to) {
  return txns.filter((t) => t.date && t.date >= from && t.date <= to && t.status === 'confirmed');
}

// ─── GST Return ─────────────────────────────────────────────────────────────

function GstReturn({ transactions, entity, period }) {
  const confirmed = filterByPeriod(transactions, period.from, period.to);

  // Income (positive amounts)
  const incomeGst15 = confirmed.filter((t) => t.amount > 0 && t.confirmedGst === '15');
  const incomeGst0  = confirmed.filter((t) => t.amount > 0 && t.confirmedGst === '0');
  const incomeExempt = confirmed.filter((t) => t.amount > 0 && (t.confirmedGst === 'exempt' || t.confirmedGst === 'no_gst'));

  // Expenses (negative amounts — purchases)
  const expGst15 = confirmed.filter((t) => t.amount < 0 && t.confirmedGst === '15');
  const expGst0  = confirmed.filter((t) => t.amount < 0 && t.confirmedGst === '0');

  const totalSalesInclGst  = incomeGst15.reduce((s, t) => s + t.amount, 0);
  const totalZeroRated     = incomeGst0.reduce((s, t) => s + t.amount, 0);
  const outputTax          = extractGst(totalSalesInclGst);

  const totalPurchasesInclGst = Math.abs(expGst15.reduce((s, t) => s + t.amount, 0));
  const inputTax              = extractGst(totalPurchasesInclGst);
  const netGst                = outputTax - inputTax;

  if (!entity.isGstRegistered) {
    return (
      <div className="alert alert-warning">
        <span>⚠️</span>
        <div>Your business is not GST registered. GST returns are not applicable. Transactions have been coded without GST.</div>
      </div>
    );
  }

  if (confirmed.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">📋</div>
        <div className="empty-state-title">No confirmed transactions in this period</div>
        <div className="empty-state-sub">Go back to Review & Confirm to confirm transactions for this period</div>
      </div>
    );
  }

  return (
    <div>
      <div className="report-title">GST Return</div>
      <div className="report-meta">
        {entity.name} · GST No. {entity.gstNumber || 'N/A'} · {entity.gstBasis === 'invoice' ? 'Invoice Basis' : 'Payments Basis'}
        <br />Period: {fmtShortDate(period.from)} to {fmtShortDate(period.to)}
      </div>

      {/* Section 1: Output tax */}
      <div className="gst-section">
        <div className="gst-section-header">Section 1 — GST on Sales and Income</div>
        <div className="gst-row">
          <span><span className="box-num">Box 5</span>Total sales and income (GST-inclusive)</span>
          <span className="amount-val">{fmtAmt(totalSalesInclGst + totalZeroRated)}</span>
        </div>
        <div className="gst-row">
          <span><span className="box-num">Box 6</span>Zero-rated supplies included above</span>
          <span className="amount-val">{fmtAmt(totalZeroRated)}</span>
        </div>
        {incomeExempt.length > 0 && (
          <div className="gst-row" style={{ color: 'var(--gray-500)' }}>
            <span>Exempt / No GST income (not included in Box 5)</span>
            <span className="amount-val">{fmtAmt(incomeExempt.reduce((s, t) => s + t.amount, 0))}</span>
          </div>
        )}
        <div className="gst-row subtotal">
          <span><span className="box-num">Box 8</span>Total GST collected (output tax)</span>
          <span className="amount-val amount-negative">{fmtAmt(outputTax)}</span>
        </div>
      </div>

      {/* Section 2: Input tax */}
      <div className="gst-section">
        <div className="gst-section-header">Section 2 — GST on Purchases and Expenses</div>
        <div className="gst-row">
          <span><span className="box-num">Box 9</span>Total purchases and expenses (GST-inclusive)</span>
          <span className="amount-val">{fmtAmt(totalPurchasesInclGst)}</span>
        </div>
        <div className="gst-row subtotal">
          <span><span className="box-num">Box 11</span>Total GST input tax claimed</span>
          <span className="amount-val amount-positive">{fmtAmt(inputTax)}</span>
        </div>
      </div>

      {/* Net */}
      <div className="gst-section">
        <div className="gst-section-header">Section 3 — Net GST</div>
        <div className="gst-row">
          <span>Output tax (Box 8)</span>
          <span className="amount-val">{fmtAmt(outputTax)}</span>
        </div>
        <div className="gst-row">
          <span>Less input tax (Box 11)</span>
          <span className="amount-val">({fmtAmt(inputTax)})</span>
        </div>
        <div className={`gst-row total`}>
          <span>
            <span className="box-num">Box 12</span>
            {netGst >= 0 ? 'NET GST TO PAY TO IRD' : 'NET GST REFUND FROM IRD'}
          </span>
          <span className="amount-val">
            {netGst >= 0 ? fmtAmt(netGst) : `(${fmtAmt(Math.abs(netGst))})`}
          </span>
        </div>
      </div>

      <div className="alert alert-warning" style={{ marginTop: 8 }}>
        <span>⚠️</span>
        <div>
          <strong>Important:</strong> This is a draft based on your confirmed bank transactions only.
          You must also include any invoices issued/received but not yet paid (if on Invoice Basis).
          Always have your accountant review before filing with IRD.
          Due date: 28th of the month following the period end.
        </div>
      </div>
    </div>
  );
}

// ─── P&L (Income Statement) ──────────────────────────────────────────────────

function ProfitLoss({ transactions, entity, period }) {
  const confirmed = filterByPeriod(transactions, period.from, period.to);

  if (confirmed.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">📊</div>
        <div className="empty-state-title">No confirmed transactions in this period</div>
        <div className="empty-state-sub">Confirm transactions in the Review step first</div>
      </div>
    );
  }

  // Group by account type and code
  const byAccount = {};
  confirmed.forEach((t) => {
    const code = t.confirmedAccountCode || '3250';
    if (!byAccount[code]) {
      const acct = ACCOUNTS.find((a) => a.code === code);
      byAccount[code] = {
        code,
        name: t.confirmedAccountName || acct?.name || 'Other',
        type: acct?.type || 'expense',
        total: 0,
        exclGst: 0,
      };
    }
    // For P&L, use GST-exclusive amounts
    const gstIncl = t.amount;
    const gstRate = t.confirmedGst;
    const excl = gstRate === '15' ? gstIncl / 1.15 : gstIncl;
    byAccount[code].total += gstIncl;
    byAccount[code].exclGst += excl;
  });

  const income = Object.values(byAccount).filter((a) => a.type === 'income').sort((a, b) => b.exclGst - a.exclGst);
  const cos = Object.values(byAccount).filter((a) => a.type === 'cos');
  const expenses = Object.values(byAccount).filter((a) => a.type === 'expense').sort((a, b) => a.exclGst - b.exclGst);
  const transfers = Object.values(byAccount).filter((a) => a.type === 'transfer');

  const totalIncome = income.reduce((s, a) => s + a.exclGst, 0);
  const totalCos = cos.reduce((s, a) => s + Math.abs(a.exclGst), 0);
  const grossProfit = totalIncome - totalCos;
  const totalExpenses = expenses.reduce((s, a) => s + Math.abs(a.exclGst), 0);
  const netProfit = grossProfit - totalExpenses;

  const Row = ({ label, amount, indent, bold, isTotal, highlight }) => (
    <div className={`pl-row ${indent ? 'account-row' : ''} ${isTotal ? 'section-total' : ''} ${highlight ? 'net-profit' : ''}`}>
      <span>{label}</span>
      <span
        className="pl-amount"
        style={{
          color: amount < 0
            ? 'var(--red)'
            : amount > 0 && bold
            ? (highlight ? 'var(--white)' : 'var(--teal)')
            : '',
          fontWeight: bold ? 700 : 400,
        }}
      >
        {fmtAmt(amount, true)}
      </span>
    </div>
  );

  return (
    <div>
      <div className="report-title">Income Statement (Profit & Loss)</div>
      <div className="report-meta">
        {entity.name} · Period: {fmtShortDate(period.from)} to {fmtShortDate(period.to)}
        <br />All amounts are GST-exclusive (ex-GST). Figures are unaudited — prepared from bank transactions.
      </div>

      {/* Income */}
      <div className="pl-section">
        <div className="gst-section-header">Income</div>
        {income.map((a) => (
          <Row key={a.code} label={`${a.code} ${a.name}`} amount={a.exclGst} indent />
        ))}
        {income.length === 0 && <div className="pl-row account-row" style={{ color: 'var(--gray-400)' }}>No income transactions</div>}
        <Row label="Total Income" amount={totalIncome} bold isTotal />
      </div>

      {/* Cost of Sales */}
      {cos.length > 0 && (
        <div className="pl-section">
          <div className="gst-section-header">Cost of Sales</div>
          {cos.map((a) => (
            <Row key={a.code} label={`${a.code} ${a.name}`} amount={-Math.abs(a.exclGst)} indent />
          ))}
          <Row label="Total Cost of Sales" amount={-totalCos} bold isTotal />
          <Row label="Gross Profit" amount={grossProfit} bold />
        </div>
      )}

      {/* Expenses */}
      <div className="pl-section">
        <div className="gst-section-header">Operating Expenses</div>
        {expenses.map((a) => (
          <Row key={a.code} label={`${a.code} ${a.name}`} amount={-Math.abs(a.exclGst)} indent />
        ))}
        {expenses.length === 0 && <div className="pl-row account-row" style={{ color: 'var(--gray-400)' }}>No expense transactions</div>}
        <Row label="Total Expenses" amount={-totalExpenses} bold isTotal />
      </div>

      {/* Net Profit */}
      <Row label={`NET ${netProfit >= 0 ? 'PROFIT' : 'LOSS'} (BEFORE TAX)`} amount={netProfit} bold highlight />

      {transfers.length > 0 && (
        <div className="pl-section" style={{ marginTop: 24 }}>
          <div className="gst-section-header">Excluded from P&L (transfers / tax payments / drawings)</div>
          {transfers.map((a) => (
            <Row key={a.code} label={`${a.code} ${a.name}`} amount={a.total} indent />
          ))}
        </div>
      )}

      <div className="alert alert-info" style={{ marginTop: 16 }}>
        <span>ℹ️</span>
        <div>
          This P&L is based on confirmed bank transactions only and does not include depreciation, accruals,
          or non-cash items. It is unaudited and should be reviewed by your accountant before use for tax purposes.
        </div>
      </div>
    </div>
  );
}

// ─── Annual Accounts ─────────────────────────────────────────────────────────

function AnnualAccounts({ transactions, entity }) {
  // Determine financial year
  const [yearEnd, setYearEnd] = useState(() => {
    const now = new Date();
    const [dd, mm] = (entity.financialYearEnd || '31-03').split('-');
    const yearEndDate = new Date(now.getFullYear(), Number(mm) - 1, Number(dd));
    if (now > yearEndDate) return now.getFullYear();
    return now.getFullYear() - 1;
  });

  const [endM, endD] = (entity.financialYearEnd || '31-03').split('-').map(Number);
  const yearEndStr = `${yearEnd}-${String(endM).padStart(2, '0')}-${String(endD).padStart(2, '0')}`;
  const yearStartStr = `${yearEnd - 1}-${String(endM).padStart(2, '0')}-${String(endD + 1 > 28 ? 1 : endD + 1).padStart(2, '0')}`;
  // Simple: just start from the 1st of the month after year end, one year earlier
  const startDate = (() => {
    const d = new Date(yearEnd - 1, endM - 1, endD + 1);
    return d.toISOString().substring(0, 10);
  })();

  const period = { from: startDate, to: yearEndStr };
  const confirmed = filterByPeriod(transactions, period.from, period.to);

  const byAccount = {};
  confirmed.forEach((t) => {
    const code = t.confirmedAccountCode || '3250';
    if (!byAccount[code]) {
      const acct = ACCOUNTS.find((a) => a.code === code);
      byAccount[code] = {
        code,
        name: t.confirmedAccountName || acct?.name || 'Other',
        type: acct?.type || 'expense',
        total: 0,
        exclGst: 0,
      };
    }
    const excl = t.confirmedGst === '15' ? t.amount / 1.15 : t.amount;
    byAccount[code].total += t.amount;
    byAccount[code].exclGst += excl;
  });

  const income = Object.values(byAccount).filter((a) => a.type === 'income');
  const cos = Object.values(byAccount).filter((a) => a.type === 'cos');
  const expenses = Object.values(byAccount).filter((a) => a.type === 'expense');

  const totalIncome = income.reduce((s, a) => s + a.exclGst, 0);
  const totalCos = cos.reduce((s, a) => s + Math.abs(a.exclGst), 0);
  const grossProfit = totalIncome - totalCos;
  const totalExpenses = expenses.reduce((s, a) => s + Math.abs(a.exclGst), 0);
  const netProfit = grossProfit - totalExpenses;

  // Balance sheet items (simplified)
  const cashBalance = confirmed.length > 0
    ? transactions.filter((t) => t.status === 'confirmed' && t.balance && !isNaN(t.balance))
    : [];
  const lastBalance = cashBalance.length > 0
    ? cashBalance[cashBalance.length - 1].balance
    : null;

  const gstPayable = (() => {
    const outputGst = income.reduce((s, a) => s + (a.exclGst > 0 && a.total > 0 ? extractGst(a.total) : 0), 0);
    const inputGst = expenses.reduce((s, a) => s + (a.total < 0 ? extractGst(Math.abs(a.total)) : 0), 0);
    return outputGst - inputGst;
  })();

  if (confirmed.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">📄</div>
        <div className="empty-state-title">No transactions for this financial year</div>
        <div className="empty-state-sub">Import and confirm transactions for the year ending {fmtShortDate(yearEndStr)}</div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <div className="report-title">Annual Financial Statements</div>
          <div className="report-meta">
            {entity.name} · Year ended {fmtShortDate(yearEndStr)}
            <br />Unaudited — prepared from bank transactions only
          </div>
        </div>
        <div>
          <select
            className="form-select"
            value={yearEnd}
            onChange={(e) => setYearEnd(Number(e.target.value))}
          >
            {[0, 1, 2, 3].map((offset) => {
              const y = new Date().getFullYear() - offset;
              return <option key={y} value={y}>Year ended {String(endD).padStart(2,'0')}/{String(endM).padStart(2,'0')}/{y}</option>;
            })}
          </select>
        </div>
      </div>

      {/* Profit & Loss Summary */}
      <div style={{ marginBottom: 32 }}>
        <div className="gst-section-header" style={{ marginBottom: 12 }}>INCOME STATEMENT — Year ended {fmtShortDate(yearEndStr)}</div>
        {income.map((a) => (
          <div key={a.code} className="pl-row account-row">
            <span>{a.code} {a.name}</span>
            <span className="pl-amount">{fmtAmt(a.exclGst)}</span>
          </div>
        ))}
        <div className="pl-row section-total"><span>Total Income</span><span>{fmtAmt(totalIncome)}</span></div>
        {cos.length > 0 && (
          <>
            {cos.map((a) => (
              <div key={a.code} className="pl-row account-row">
                <span>{a.code} {a.name}</span>
                <span className="pl-amount">{fmtAmt(-Math.abs(a.exclGst), true)}</span>
              </div>
            ))}
            <div className="pl-row section-total"><span>Gross Profit</span><span>{fmtAmt(grossProfit)}</span></div>
          </>
        )}
        {expenses.map((a) => (
          <div key={a.code} className="pl-row account-row">
            <span>{a.code} {a.name}</span>
            <span className="pl-amount" style={{ color: 'var(--gray-700)' }}>{fmtAmt(-Math.abs(a.exclGst), true)}</span>
          </div>
        ))}
        <div className="pl-row section-total"><span>Total Expenses</span><span>{fmtAmt(-totalExpenses, true)}</span></div>
        <div className="pl-row net-profit">
          <span>NET {netProfit >= 0 ? 'PROFIT' : 'LOSS'} BEFORE TAX</span>
          <span>{fmtAmt(netProfit)}</span>
        </div>
      </div>

      {/* Simplified Balance Sheet Note */}
      <div>
        <div className="gst-section-header" style={{ marginBottom: 12 }}>BALANCE SHEET NOTE — As at {fmtShortDate(yearEndStr)}</div>
        <div className="alert alert-warning" style={{ marginBottom: 12 }}>
          <span>⚠️</span>
          <div>The balance sheet below is <strong>approximate and simplified</strong> — it is derived from bank transactions only and does not include accounts receivable, accounts payable, fixed assets, depreciation, or other non-cash items. Have your accountant prepare a full Balance Sheet.</div>
        </div>
        {lastBalance !== null && (
          <div className="pl-row account-row">
            <span>Cash at Bank (closing balance)</span>
            <span className="pl-amount">{fmtAmt(lastBalance)}</span>
          </div>
        )}
        <div className="pl-row account-row">
          <span>Estimated GST {gstPayable >= 0 ? 'payable' : 'receivable'} (net)</span>
          <span className="pl-amount" style={{ color: gstPayable > 0 ? 'var(--red)' : 'var(--teal)' }}>
            {fmtAmt(Math.abs(gstPayable), true)}
          </span>
        </div>
        <div className="pl-row account-row">
          <span>Retained earnings from confirmed transactions (approx.)</span>
          <span className="pl-amount">{fmtAmt(netProfit)}</span>
        </div>
      </div>
    </div>
  );
}

// ─── Main Reports Component ──────────────────────────────────────────────────

export default function Reports({ transactions, entity, onBack }) {
  const [activeTab, setActiveTab] = useState('gst');

  const confirmedTxns = useMemo(
    () => transactions.filter((t) => t.status === 'confirmed'),
    [transactions]
  );

  const months = useMemo(() => getMonths(confirmedTxns), [confirmedTxns]);
  const gstPeriods = useMemo(
    () => getGstPeriods(confirmedTxns, entity.filingFrequency || '2monthly'),
    [confirmedTxns, entity.filingFrequency]
  );

  const [selectedGstPeriod, setSelectedGstPeriod] = useState(0);
  const [plFrom, setPlFrom] = useState(months[0] ? `${months[0]}-01` : '');
  const [plTo, setPlTo] = useState(() => {
    const last = months[months.length - 1];
    if (!last) return '';
    const [y, m] = last.split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    return `${last}-${String(lastDay).padStart(2, '0')}`;
  });

  const plPeriod = { from: plFrom, to: plTo };

  const handlePrint = () => window.print();

  if (confirmedTxns.length === 0) {
    return (
      <div className="card">
        <div className="empty-state">
          <div className="empty-state-icon">📊</div>
          <div className="empty-state-title">No confirmed transactions yet</div>
          <div className="empty-state-sub">Go back and confirm some transactions to generate reports</div>
        </div>
        <div className="action-bar">
          <button className="btn btn-secondary" onClick={onBack}>← Back to Review</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Financial Reports</div>
            <div className="card-subtitle">
              Based on {confirmedTxns.length} confirmed transactions
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-secondary no-print" onClick={handlePrint}>🖨 Print / Save PDF</button>
            <button className="btn btn-secondary no-print" onClick={onBack}>← Edit Transactions</button>
          </div>
        </div>

        {/* Tab bar */}
        <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--gray-100)' }} className="no-print">
          <div className="report-tabs">
            <button className={`report-tab ${activeTab === 'gst' ? 'active' : ''}`} onClick={() => setActiveTab('gst')}>
              📋 GST Return
            </button>
            <button className={`report-tab ${activeTab === 'pl' ? 'active' : ''}`} onClick={() => setActiveTab('pl')}>
              📈 Income Statement
            </button>
            <button className={`report-tab ${activeTab === 'annual' ? 'active' : ''}`} onClick={() => setActiveTab('annual')}>
              📄 Annual Accounts
            </button>
          </div>
        </div>

        {/* Period pickers */}
        {activeTab === 'gst' && gstPeriods.length > 0 && (
          <div className="report-period-picker no-print">
            <label>GST Period:</label>
            <select
              className="form-select"
              value={selectedGstPeriod}
              onChange={(e) => setSelectedGstPeriod(Number(e.target.value))}
              style={{ width: 260 }}
            >
              {gstPeriods.map((p, i) => (
                <option key={i} value={i}>{p.label}</option>
              ))}
            </select>
            <span className="text-muted text-sm">
              Filing frequency: {entity.filingFrequency === 'monthly' ? 'Monthly' : entity.filingFrequency === '2monthly' ? '2-Monthly' : '6-Monthly'}
            </span>
          </div>
        )}

        {activeTab === 'pl' && (
          <div className="report-period-picker no-print">
            <label>From:</label>
            <input
              type="date"
              className="form-input"
              value={plFrom}
              onChange={(e) => setPlFrom(e.target.value)}
              style={{ width: 160 }}
            />
            <label>To:</label>
            <input
              type="date"
              className="form-input"
              value={plTo}
              onChange={(e) => setPlTo(e.target.value)}
              style={{ width: 160 }}
            />
          </div>
        )}

        <div className="report-body">
          {activeTab === 'gst' && gstPeriods.length > 0 && (
            <GstReturn
              transactions={transactions}
              entity={entity}
              period={gstPeriods[selectedGstPeriod]}
            />
          )}
          {activeTab === 'gst' && gstPeriods.length === 0 && (
            <div className="empty-state">
              <div className="empty-state-icon">📋</div>
              <div className="empty-state-title">No transactions to generate a GST return</div>
            </div>
          )}
          {activeTab === 'pl' && plFrom && plTo && (
            <ProfitLoss
              transactions={transactions}
              entity={entity}
              period={plPeriod}
            />
          )}
          {activeTab === 'annual' && (
            <AnnualAccounts transactions={transactions} entity={entity} />
          )}
        </div>
      </div>
    </div>
  );
}
