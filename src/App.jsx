import { useState, useEffect, useCallback } from 'react';
import EntitySetup from './components/EntitySetup.jsx';
import BankImport from './components/BankImport.jsx';
import TransactionReview from './components/TransactionReview.jsx';
import Reports from './components/Reports.jsx';

const STEPS = [
  { id: 1, label: 'Business Setup' },
  { id: 2, label: 'Import Bank Data' },
  { id: 3, label: 'Review & Confirm' },
  { id: 4, label: 'Generate Reports' },
];

const DEFAULT_ENTITY = {
  name: '',
  tradingName: '',
  gstNumber: '',
  isGstRegistered: true,
  filingFrequency: '2monthly',
  gstBasis: 'invoice',
  financialYearEnd: '31-03',
  businessType: 'company',
};

export default function App() {
  const [step, setStep] = useState(1);
  const [entity, setEntity] = useState(DEFAULT_ENTITY);
  const [transactions, setTransactions] = useState([]);
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiProgress, setAiProgress] = useState({ done: 0, total: 0 });
  const [aiError, setAiError] = useState(null);

  // Persist state to localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('nzbk-state');
      if (saved) {
        const { entity: e, transactions: t, step: s } = JSON.parse(saved);
        if (e) setEntity(e);
        if (t && t.length > 0) setTransactions(t);
        if (s && s > 1) setStep(s);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('nzbk-state', JSON.stringify({ entity, transactions, step }));
    } catch {}
  }, [entity, transactions, step]);

  const handleRunAI = useCallback(async () => {
    const toAnalyse = transactions.filter((t) => t.status === 'imported' || t.status === 'pending');
    if (toAnalyse.length === 0) return;

    setLoadingAI(true);
    setAiError(null);
    setAiProgress({ done: 0, total: toAnalyse.length });

    const BATCH = 20;
    const allSuggestions = [];

    for (let i = 0; i < toAnalyse.length; i += BATCH) {
      const batch = toAnalyse.slice(i, i + BATCH);
      try {
        const res = await fetch('/api/suggest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transactions: batch, entity }),
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
          throw new Error(err.error || `API error ${res.status}`);
        }

        const data = await res.json();
        if (data.suggestions) allSuggestions.push(...data.suggestions);
      } catch (err) {
        setAiError(err.message);
        setLoadingAI(false);
        return;
      }
      setAiProgress({ done: Math.min(i + BATCH, toAnalyse.length), total: toAnalyse.length });
    }

    // Apply suggestions
    setTransactions((prev) =>
      prev.map((t) => {
        const s = allSuggestions.find((x) => x.id === t.id);
        if (!s) return t;
        return {
          ...t,
          status: 'pending',
          suggestedAccountCode: s.accountCode,
          suggestedAccountName: s.accountName,
          suggestedGst: s.gstRate,
          confidence: s.confidence,
          reasoning: s.reasoning,
          // Keep confirmed values if already confirmed
          confirmedAccountCode: t.confirmedAccountCode,
          confirmedAccountName: t.confirmedAccountName,
          confirmedGst: t.confirmedGst,
        };
      })
    );

    setLoadingAI(false);
    setAiProgress({ done: 0, total: 0 });
  }, [transactions, entity]);

  const canGoBack = step > 1;
  const goBack = () => setStep((s) => Math.max(1, s - 1));

  const completedStep = (n) => {
    if (n === 1) return entity.name.trim() !== '';
    if (n === 2) return transactions.length > 0;
    if (n === 3) return transactions.some((t) => t.status === 'confirmed');
    return false;
  };

  return (
    <div className="app">
      {/* Header */}
      <header className="app-header">
        <div className="header-logo">
          <div className="header-logo-icon">$</div>
          <div>
            <div className="header-title">NZ Bookkeeping Assistant</div>
            <div className="header-subtitle">AI-powered · GST-aware · IRD-ready</div>
          </div>
        </div>
        {entity.name && (
          <div className="header-entity">
            {entity.name}
            {entity.gstNumber && <span style={{ opacity: 0.7 }}> · GST {entity.gstNumber}</span>}
          </div>
        )}
      </header>

      {/* Step indicator */}
      <nav className="step-indicator">
        <div className="step-indicator-inner">
          {STEPS.map((s, i) => {
            const done = s.id < step || completedStep(s.id);
            const active = s.id === step;
            const clickable = s.id < step || (s.id === step + 1 && completedStep(step));
            return (
              <div key={s.id} style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
                <div
                  className={`step-item ${done ? 'done' : ''} ${active ? 'active' : ''} ${clickable ? 'clickable' : ''}`}
                  onClick={() => clickable && setStep(s.id)}
                  style={{ flex: 'none' }}
                >
                  <div className="step-num">
                    {done && !active ? '✓' : s.id}
                  </div>
                  <span className="step-label">{s.label}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className={`step-connector ${done ? 'done' : ''}`} />
                )}
              </div>
            );
          })}
        </div>
      </nav>

      {/* Main content */}
      <main className="main-content">
        {step === 1 && (
          <EntitySetup
            entity={entity}
            setEntity={setEntity}
            onNext={() => setStep(2)}
          />
        )}
        {step === 2 && (
          <BankImport
            transactions={transactions}
            setTransactions={setTransactions}
            onBack={goBack}
            onNext={() => setStep(3)}
          />
        )}
        {step === 3 && (
          <TransactionReview
            transactions={transactions}
            setTransactions={setTransactions}
            entity={entity}
            onRunAI={handleRunAI}
            loadingAI={loadingAI}
            aiProgress={aiProgress}
            aiError={aiError}
            setAiError={setAiError}
            onBack={goBack}
            onNext={() => setStep(4)}
          />
        )}
        {step === 4 && (
          <Reports
            transactions={transactions}
            entity={entity}
            onBack={goBack}
          />
        )}
      </main>
    </div>
  );
}
