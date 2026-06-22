const BUSINESS_TYPES = [
  { value: 'soletrader', label: 'Sole Trader' },
  { value: 'company', label: 'Limited Company' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'trust', label: 'Trust' },
  { value: 'other', label: 'Other' },
];

const FILING_FREQUENCIES = [
  { value: 'monthly', label: 'Monthly' },
  { value: '2monthly', label: '2-Monthly (default)' },
  { value: '6monthly', label: '6-Monthly' },
];

const GST_BASES = [
  { value: 'invoice', label: 'Invoice Basis', hint: 'Most common. GST reported when invoices are issued/received.' },
  { value: 'payments', label: 'Payments Basis', hint: 'GST reported when payment is actually made or received.' },
];

export default function EntitySetup({ entity, setEntity, onNext }) {
  const set = (key, val) => setEntity((prev) => ({ ...prev, [key]: val }));

  const valid =
    entity.name.trim() &&
    entity.businessType &&
    (!entity.isGstRegistered || entity.gstNumber.trim());

  const handleNext = () => {
    if (valid) onNext();
  };

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Business Details</div>
            <div className="card-subtitle">
              This information is used for GST returns and financial reports
            </div>
          </div>
        </div>

        <div className="card-body">
          {/* Business Info */}
          <div className="form-section">
            <div className="form-section-title">Business Information</div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">
                  Legal Business Name <span className="required">*</span>
                </label>
                <input
                  className="form-input"
                  value={entity.name}
                  onChange={(e) => set('name', e.target.value)}
                  placeholder="e.g. Smith Consulting Ltd"
                />
                <span className="form-hint">As registered with Companies Office or IRD</span>
              </div>
              <div className="form-group">
                <label className="form-label">Trading Name (if different)</label>
                <input
                  className="form-input"
                  value={entity.tradingName}
                  onChange={(e) => set('tradingName', e.target.value)}
                  placeholder="e.g. SmithCo"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">
                  Business Type <span className="required">*</span>
                </label>
                <select
                  className="form-select"
                  value={entity.businessType}
                  onChange={(e) => set('businessType', e.target.value)}
                >
                  <option value="">Select…</option>
                  {BUSINESS_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Financial Year End</label>
                <select
                  className="form-select"
                  value={entity.financialYearEnd}
                  onChange={(e) => set('financialYearEnd', e.target.value)}
                >
                  <option value="31-03">31 March (NZ standard)</option>
                  <option value="31-12">31 December</option>
                  <option value="30-06">30 June</option>
                  <option value="30-09">30 September</option>
                </select>
              </div>
            </div>
          </div>

          {/* GST */}
          <div className="form-section">
            <div className="form-section-title">GST Registration</div>

            <div className="form-row single" style={{ marginBottom: 16 }}>
              <div className="form-group">
                <label className="form-label">GST Registration Status</label>
                <div className="radio-group">
                  <label className={`radio-option ${entity.isGstRegistered ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="gstStatus"
                      checked={entity.isGstRegistered}
                      onChange={() => set('isGstRegistered', true)}
                    />
                    ✅ GST Registered
                  </label>
                  <label className={`radio-option ${!entity.isGstRegistered ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="gstStatus"
                      checked={!entity.isGstRegistered}
                      onChange={() => set('isGstRegistered', false)}
                    />
                    Not GST Registered
                  </label>
                </div>
                <span className="form-hint">
                  Businesses with turnover over $60,000 per year must register for GST
                </span>
              </div>
            </div>

            {entity.isGstRegistered && (
              <>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">
                      IRD GST Number <span className="required">*</span>
                    </label>
                    <input
                      className="form-input"
                      value={entity.gstNumber}
                      onChange={(e) => set('gstNumber', e.target.value)}
                      placeholder="e.g. 123-456-789"
                    />
                    <span className="form-hint">
                      9-digit number from your GST registration (with or without dashes)
                    </span>
                  </div>
                  <div className="form-group">
                    <label className="form-label">GST Filing Frequency</label>
                    <select
                      className="form-select"
                      value={entity.filingFrequency}
                      onChange={(e) => set('filingFrequency', e.target.value)}
                    >
                      {FILING_FREQUENCIES.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                    <span className="form-hint">
                      As approved by IRD. New businesses usually start on 2-monthly.
                    </span>
                  </div>
                </div>

                <div className="form-row single">
                  <div className="form-group">
                    <label className="form-label">GST Accounting Basis</label>
                    <div className="radio-group">
                      {GST_BASES.map((b) => (
                        <label
                          key={b.value}
                          className={`radio-option ${entity.gstBasis === b.value ? 'selected' : ''}`}
                        >
                          <input
                            type="radio"
                            name="gstBasis"
                            checked={entity.gstBasis === b.value}
                            onChange={() => set('gstBasis', b.value)}
                          />
                          <div>
                            <div>{b.label}</div>
                            <div style={{ fontSize: 11, opacity: 0.7, fontWeight: 400 }}>{b.hint}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Info box */}
          <div className="alert alert-info">
            <span>ℹ️</span>
            <div>
              <strong>New Zealand GST rate is 15%.</strong> All amounts in this app are in NZD.
              GST is calculated using the fraction 3/23 (equivalent to 15/115) of the GST-inclusive amount.
              Make sure your details match your IRD records before filing returns.
            </div>
          </div>
        </div>

        <div className="action-bar">
          <span className="text-muted text-sm">
            {!valid && (
              <span>
                {!entity.name.trim()
                  ? 'Enter your business name to continue'
                  : entity.isGstRegistered && !entity.gstNumber.trim()
                  ? 'Enter your GST number to continue'
                  : !entity.businessType
                  ? 'Select your business type to continue'
                  : ''}
              </span>
            )}
          </span>
          <div className="action-bar-right">
            <button className="btn btn-primary btn-lg" onClick={handleNext} disabled={!valid}>
              Continue — Import Bank Data →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
