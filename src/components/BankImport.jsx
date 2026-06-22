import { useState, useRef, useCallback } from 'react';

// Dynamically import papaparse
let Papa;
const getPapa = async () => {
  if (!Papa) Papa = (await import('papaparse')).default;
  return Papa;
};

const FIELD_OPTIONS = [
  { value: '', label: '— Ignore —' },
  { value: 'date', label: '📅 Date' },
  { value: 'description', label: '📝 Description / Payee' },
  { value: 'amount', label: '💲 Amount (positive credit / negative debit)' },
  { value: 'credit', label: '💚 Credit (money in)' },
  { value: 'debit', label: '🔴 Debit (money out)' },
  { value: 'balance', label: '📊 Running Balance' },
  { value: 'ref', label: '🔖 Reference / Code' },
];

// Auto-detect column mapping from header names
function autoDetect(headers) {
  const map = {};
  headers.forEach((h) => {
    const lower = h.toLowerCase().trim();
    if (!map.date && /\bdate\b/.test(lower)) map.date = h;
    else if (!map.description && /(description|details|payee|particulars|narrative|memo|other\s*party|payee name)/.test(lower)) map.description = h;
    else if (!map.amount && /^amount$/.test(lower)) map.amount = h;
    else if (!map.credit && /(credit|cr\b|money in|deposit)/.test(lower)) map.credit = h;
    else if (!map.debit && /(debit|dr\b|money out|withdrawal)/.test(lower)) map.debit = h;
    else if (!map.balance && /(balance|running)/.test(lower)) map.balance = h;
    else if (!map.ref && /(ref|reference|code|analysis)/.test(lower)) map.ref = h;
  });
  return map;
}

// Parse NZ-style dates
function parseDate(raw) {
  if (!raw) return '';
  const s = String(raw).trim();

  // Try dd/mm/yyyy or dd-mm-yyyy
  let m = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (m) {
    const [, d, mo, y] = m;
    return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  // Try yyyy-mm-dd
  m = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (m) {
    const [, y, mo, d] = m;
    return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  // Try dd Mon yyyy
  m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/);
  if (m) {
    const months = { jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12 };
    const mo = months[m[2].toLowerCase()];
    if (mo) return `${m[3]}-${String(mo).padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  }
  return s;
}

function parseAmount(raw) {
  if (raw === undefined || raw === null || raw === '') return NaN;
  const s = String(raw).trim().replace(/[$,\s]/g, '');
  return parseFloat(s) || NaN;
}

function formatDisplayDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

const SAMPLE_DATA = [
  { date: '01/04/2024', description: 'Opening Balance', amount: 15000.00, balance: 15000.00 },
  { date: '03/04/2024', description: 'DIRECT CREDIT - ACME CORP LTD - April Invoice', amount: 5750.00, balance: 20750.00 },
  { date: '05/04/2024', description: 'EFTPOS - BUNNINGS WAREHOUSE - repairs', amount: -234.50, balance: 20515.50 },
  { date: '08/04/2024', description: 'ANZ BANK FEES - April monthly fee', amount: -18.00, balance: 20497.50 },
  { date: '10/04/2024', description: 'WAGES - JOHN SMITH - fortnight ending 10/04', amount: -2800.00, balance: 17697.50 },
  { date: '12/04/2024', description: 'DIRECT CREDIT - BETA SERVICES LTD', amount: 2300.00, balance: 19997.50 },
  { date: '15/04/2024', description: 'VODAFONE NZ - phone plan April', amount: -89.00, balance: 19908.50 },
  { date: '18/04/2024', description: 'MERIDIAN ENERGY - electricity', amount: -312.45, balance: 19596.05 },
  { date: '20/04/2024', description: 'ADOBE CREATIVE CLOUD - subscription', amount: -82.49, balance: 19513.56 },
  { date: '22/04/2024', description: 'EFTPOS - Z ENERGY - petrol', amount: -95.00, balance: 19418.56 },
  { date: '24/04/2024', description: 'IRD GST PAYMENT', amount: -1850.00, balance: 17568.56 },
  { date: '25/04/2024', description: 'WAGES - JOHN SMITH - fortnight ending 24/04', amount: -2800.00, balance: 14768.56 },
  { date: '28/04/2024', description: 'COUNTDOWN SUPERMARKET - office supplies', amount: -67.80, balance: 14700.76 },
  { date: '30/04/2024', description: 'DIRECT CREDIT - GAMMA GROUP - consulting', amount: 8625.00, balance: 23325.76 },
  { date: '02/05/2024', description: 'XERO SUBSCRIPTION - monthly', amount: -85.00, balance: 23240.76 },
  { date: '05/05/2024', description: 'OWNER DRAWINGS - transfer to personal', amount: -3000.00, balance: 20240.76 },
  { date: '07/05/2024', description: 'ACCOMMODATION - IBIS HOTEL WELLINGTON', amount: -299.00, balance: 19941.76 },
  { date: '10/05/2024', description: 'WAGES - JOHN SMITH - fortnight ending 10/05', amount: -2800.00, balance: 17141.76 },
  { date: '14/05/2024', description: 'DIRECT CREDIT - ACME CORP LTD - May Invoice', amount: 5750.00, balance: 22891.76 },
  { date: '16/05/2024', description: 'SPARK NZ - internet', amount: -119.00, balance: 22772.76 },
];

export default function BankImport({ transactions, setTransactions, onBack, onNext }) {
  const [stage, setStage] = useState(transactions.length > 0 ? 'done' : 'upload'); // upload | mapping | preview | done
  const [dragOver, setDragOver] = useState(false);
  const [rawHeaders, setRawHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [colMap, setColMap] = useState({});
  const [parseError, setParseError] = useState('');
  const [txnCount, setTxnCount] = useState(transactions.length);
  const fileRef = useRef();

  const handleFile = useCallback(async (file) => {
    if (!file) return;
    if (!file.name.endsWith('.csv') && file.type !== 'text/csv') {
      setParseError('Please upload a .csv file. Export your bank statement as CSV from your bank\'s internet banking.');
      return;
    }
    setParseError('');
    const p = await getPapa();
    p.parse(file, {
      header: false,
      skipEmptyLines: true,
      complete: (res) => {
        if (!res.data || res.data.length < 2) {
          setParseError('CSV file appears empty or has only one row.');
          return;
        }
        const headers = res.data[0].map((h) => String(h).trim());
        const rows = res.data.slice(1);
        setRawHeaders(headers);
        setRawRows(rows);
        setColMap(autoDetect(headers));
        setStage('mapping');
      },
      error: () => setParseError('Could not read the CSV file. Please check it is not corrupted.'),
    });
  }, []);

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const processTransactions = () => {
    const txns = [];
    rawRows.forEach((row, idx) => {
      const getValue = (field) => {
        const col = colMap[field];
        if (!col) return '';
        const ci = rawHeaders.indexOf(col);
        return ci >= 0 ? String(row[ci] || '').trim() : '';
      };

      const dateRaw = getValue('date');
      const desc1 = getValue('description');
      const desc2 = getValue('ref');
      const description = [desc1, desc2].filter(Boolean).join(' — ');

      let amount = NaN;
      if (colMap.amount) {
        amount = parseAmount(getValue('amount'));
      } else if (colMap.credit || colMap.debit) {
        const credit = parseAmount(getValue('credit'));
        const debit = parseAmount(getValue('debit'));
        if (!isNaN(credit) && credit !== 0) amount = Math.abs(credit);
        else if (!isNaN(debit) && debit !== 0) amount = -Math.abs(debit);
      }

      if (!dateRaw && !description && isNaN(amount)) return;
      if (isNaN(amount)) return;

      txns.push({
        id: `txn-${Date.now()}-${idx}`,
        date: parseDate(dateRaw),
        description: description || '(no description)',
        amount,
        balance: parseAmount(getValue('balance')),
        status: 'imported',
        suggestedAccountCode: null,
        suggestedAccountName: null,
        suggestedGst: null,
        confidence: null,
        reasoning: null,
        confirmedAccountCode: null,
        confirmedAccountName: null,
        confirmedGst: null,
      });
    });

    if (txns.length === 0) {
      setParseError('No valid transactions found. Please check your column mapping — especially Date and Amount.');
      return;
    }

    // Sort by date
    txns.sort((a, b) => (a.date > b.date ? 1 : -1));

    // Append to existing if any, merging by id (won't duplicate)
    setTransactions((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const newOnes = txns.filter((t) => !existingIds.has(t.id));
      return [...prev, ...newOnes];
    });
    setTxnCount(txns.length);
    setStage('done');
  };

  const loadSampleData = () => {
    const txns = SAMPLE_DATA.map((row, idx) => ({
      id: `sample-${idx}`,
      date: parseDate(row.date),
      description: row.description,
      amount: row.amount,
      balance: row.balance,
      status: 'imported',
      suggestedAccountCode: null,
      suggestedAccountName: null,
      suggestedGst: null,
      confidence: null,
      reasoning: null,
      confirmedAccountCode: null,
      confirmedAccountName: null,
      confirmedGst: null,
    }));
    setTransactions(txns);
    setTxnCount(txns.length);
    setStage('done');
  };

  const reset = () => {
    setStage('upload');
    setRawHeaders([]);
    setRawRows([]);
    setColMap({});
    setParseError('');
    setTransactions([]);
    setTxnCount(0);
  };

  const mappedFieldsFor = (header) => {
    return Object.entries(colMap).find(([, v]) => v === header)?.[0] || '';
  };

  const setMapping = (header, field) => {
    setColMap((prev) => {
      const next = { ...prev };
      // Remove this header from any other field
      Object.keys(next).forEach((k) => { if (next[k] === header) delete next[k]; });
      if (field) next[field] = header;
      return next;
    });
  };

  return (
    <div>
      {stage === 'upload' && (
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Import Bank Statement</div>
              <div className="card-subtitle">
                Upload a CSV export from your NZ bank's internet banking
              </div>
            </div>
          </div>
          <div className="card-body">
            <label
              className={`drop-zone ${dragOver ? 'drag-over' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => fileRef.current?.click()}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => handleFile(e.target.files[0])}
              />
              <div className="drop-zone-icon">📂</div>
              <div className="drop-zone-title">Drop your bank statement CSV here</div>
              <div className="drop-zone-sub">or click to browse — supports ANZ, ASB, Westpac, BNZ, Kiwibank</div>
            </label>

            {parseError && (
              <div className="alert alert-error" style={{ marginTop: 16 }}>
                <span>⚠️</span>
                <div>{parseError}</div>
              </div>
            )}

            <div className="divider" />

            <div className="alert alert-info">
              <span>💡</span>
              <div>
                <strong>How to export a CSV from your NZ bank:</strong>
                <br />ANZ: Accounts → View Transactions → Export → CSV
                <br />ASB: Accounts → Transactions → Export → CSV
                <br />Westpac: Accounts → Export → CSV
                <br />BNZ: Accounts → Download Transactions → CSV
                <br />Kiwibank: Accounts → Export → CSV
              </div>
            </div>

            <div style={{ textAlign: 'center', marginTop: 20 }}>
              <button className="btn btn-secondary" onClick={loadSampleData}>
                🧪 Try with Sample NZ Bank Data
              </button>
              <div className="text-muted text-sm" style={{ marginTop: 8 }}>
                Loads 20 example NZ transactions so you can explore the app
              </div>
            </div>
          </div>
          <div className="action-bar">
            <button className="btn btn-secondary" onClick={onBack}>← Back</button>
          </div>
        </div>
      )}

      {stage === 'mapping' && (
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Map CSV Columns</div>
              <div className="card-subtitle">
                Tell us which column contains date, description, and amount
              </div>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => setStage('upload')}>
              ← Upload different file
            </button>
          </div>
          <div className="card-body">
            {/* Column mapping */}
            <div className="form-section">
              <div className="form-section-title">
                Column Mapping — {rawHeaders.length} columns found
              </div>
              <div className="col-mapper">
                {rawHeaders.map((h) => (
                  <div key={h} className="col-mapper-row">
                    <span className="col-mapper-name">{h}</span>
                    <span className="col-mapper-arrow">→</span>
                    <div className="col-mapper-select">
                      <select
                        className="form-select"
                        value={mappedFieldsFor(h)}
                        onChange={(e) => setMapping(h, e.target.value)}
                      >
                        {FIELD_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
              <div className="form-hint" style={{ marginTop: 8 }}>
                You need at least <strong>Date</strong> and <strong>Amount</strong> (or Credit/Debit) to proceed.
                Adding <strong>Description</strong> greatly improves AI accuracy.
              </div>
            </div>

            {/* Preview */}
            <div className="form-section">
              <div className="form-section-title">Preview (first 5 rows)</div>
              <div className="preview-table-wrap">
                <table className="preview-table">
                  <thead>
                    <tr>
                      {rawHeaders.map((h) => (
                        <th key={h}>
                          {h}
                          {mappedFieldsFor(h) && (
                            <div style={{ color: 'var(--teal)', fontSize: 10, fontWeight: 700 }}>
                              → {FIELD_OPTIONS.find(o => o.value === mappedFieldsFor(h))?.label}
                            </div>
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rawRows.slice(0, 5).map((row, ri) => (
                      <tr key={ri}>
                        {rawHeaders.map((_, ci) => (
                          <td key={ci}>{row[ci]}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {parseError && (
              <div className="alert alert-error">
                <span>⚠️</span><div>{parseError}</div>
              </div>
            )}
          </div>
          <div className="action-bar">
            <button className="btn btn-secondary" onClick={() => { setStage('upload'); setParseError(''); }}>
              ← Upload different file
            </button>
            <div className="action-bar-right">
              <button
                className="btn btn-primary btn-lg"
                onClick={processTransactions}
                disabled={!(colMap.date || colMap.amount || colMap.credit)}
              >
                Process {rawRows.length} Transactions →
              </button>
            </div>
          </div>
        </div>
      )}

      {stage === 'done' && (
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Bank Data Imported</div>
              <div className="card-subtitle">Ready to analyse with AI</div>
            </div>
          </div>
          <div className="card-body">
            <div style={{ textAlign: 'center', padding: '32px 0' }}>
              <div style={{ fontSize: 56, marginBottom: 16 }}>✅</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--teal)', marginBottom: 8 }}>
                {transactions.length} transactions imported
              </div>
              {transactions.length > 0 && (
                <div className="text-muted" style={{ marginBottom: 24 }}>
                  Date range:{' '}
                  {formatDisplayDate(transactions[0]?.date)} –{' '}
                  {formatDisplayDate(transactions[transactions.length - 1]?.date)}
                </div>
              )}
              <button className="btn btn-secondary" onClick={reset}>
                🔄 Clear and re-import
              </button>
            </div>

            <div className="alert alert-success">
              <span>🤖</span>
              <div>
                <strong>Next step:</strong> Click "Review Transactions" to have AI suggest account codes
                and GST rates for each transaction. You'll be able to review and confirm each suggestion
                before anything is finalised.
              </div>
            </div>
          </div>
          <div className="action-bar">
            <button className="btn btn-secondary" onClick={onBack}>← Back to Business Setup</button>
            <div className="action-bar-right">
              <button className="btn btn-primary btn-lg" onClick={onNext}>
                Review {transactions.length} Transactions →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
