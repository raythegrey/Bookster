export const ACCOUNTS = [
  // ─── INCOME ──────────────────────────────────────────────────
  { code: '1000', name: 'Sales', type: 'income', subtype: 'operating', gst: '15', description: 'Revenue from goods sold' },
  { code: '1010', name: 'Export Sales', type: 'income', subtype: 'operating', gst: '0', description: 'Goods exported from NZ' },
  { code: '1020', name: 'Service Income', type: 'income', subtype: 'operating', gst: '15', description: 'Revenue from services' },
  { code: '1030', name: 'Other Income', type: 'income', subtype: 'other', gst: '15', description: 'Miscellaneous income' },
  { code: '1040', name: 'Interest Received', type: 'income', subtype: 'other', gst: 'exempt', description: 'Bank interest earned' },
  { code: '1050', name: 'Commercial Rental Income', type: 'income', subtype: 'other', gst: '15', description: 'Commercial property rental' },
  { code: '1060', name: 'Residential Rental Income', type: 'income', subtype: 'other', gst: 'exempt', description: 'Residential property rental (GST exempt)' },
  { code: '1070', name: 'Grants & Subsidies', type: 'income', subtype: 'other', gst: '0', description: 'Government grants, MBIE, etc.' },

  // ─── COST OF SALES ───────────────────────────────────────────
  { code: '2000', name: 'Cost of Goods Sold', type: 'cos', subtype: 'cos', gst: '15', description: 'Direct cost of goods sold' },
  { code: '2010', name: 'Direct Labour', type: 'cos', subtype: 'cos', gst: 'no_gst', description: 'Labour directly related to products/services' },
  { code: '2020', name: 'Freight & Courier (Purchases)', type: 'cos', subtype: 'cos', gst: '15', description: 'Inbound freight costs' },

  // ─── EXPENSES ────────────────────────────────────────────────
  { code: '3000', name: 'Wages & Salaries', type: 'expense', subtype: 'staff', gst: 'no_gst', description: 'Employee wages and salaries (PAYE deducted at source)' },
  { code: '3010', name: 'ACC Levies', type: 'expense', subtype: 'staff', gst: 'no_gst', description: 'Accident Compensation Corporation levies' },
  { code: '3020', name: 'KiwiSaver Employer Contributions', type: 'expense', subtype: 'staff', gst: 'no_gst', description: 'Employer KiwiSaver contributions' },
  { code: '3030', name: 'Rent & Occupancy', type: 'expense', subtype: 'premises', gst: '15', description: 'Office, shop, or warehouse rent' },
  { code: '3040', name: 'Power & Gas', type: 'expense', subtype: 'premises', gst: '15', description: 'Electricity and gas for business premises' },
  { code: '3050', name: 'Telephone & Internet', type: 'expense', subtype: 'premises', gst: '15', description: 'Phone and broadband costs' },
  { code: '3060', name: 'Office Supplies & Stationery', type: 'expense', subtype: 'admin', gst: '15', description: 'Paper, pens, printing, small office items' },
  { code: '3070', name: 'Postage & Freight (Sales)', type: 'expense', subtype: 'admin', gst: '15', description: 'Outbound postage and courier' },
  { code: '3080', name: 'Accounting & Audit Fees', type: 'expense', subtype: 'professional', gst: '15', description: 'Accountant, bookkeeper, auditor fees' },
  { code: '3090', name: 'Legal Fees', type: 'expense', subtype: 'professional', gst: '15', description: 'Solicitor and legal costs' },
  { code: '3100', name: 'Consulting Fees', type: 'expense', subtype: 'professional', gst: '15', description: 'Business consultants and contractors' },
  { code: '3110', name: 'Marketing & Advertising', type: 'expense', subtype: 'marketing', gst: '15', description: 'Ads, brochures, PR' },
  { code: '3120', name: 'Website & Software (NZ)', type: 'expense', subtype: 'marketing', gst: '15', description: 'Xero, MYOB, NZ-hosted software subscriptions' },
  { code: '3130', name: 'Software Subscriptions (Overseas)', type: 'expense', subtype: 'marketing', gst: '0', description: 'Adobe, Microsoft 365, Google Workspace, Zoom, Slack, GitHub, etc.' },
  { code: '3140', name: 'Motor Vehicle - Fuel', type: 'expense', subtype: 'vehicle', gst: '15', description: 'Petrol and diesel for business vehicle' },
  { code: '3150', name: 'Motor Vehicle - Maintenance', type: 'expense', subtype: 'vehicle', gst: '15', description: 'WOF, servicing, tyres, registration' },
  { code: '3160', name: 'Travel & Accommodation', type: 'expense', subtype: 'travel', gst: '15', description: 'Domestic travel for business purposes' },
  { code: '3170', name: 'Meals & Entertainment', type: 'expense', subtype: 'travel', gst: '15', description: 'Client entertainment and staff meals (50% deductible)' },
  { code: '3180', name: 'Insurance', type: 'expense', subtype: 'insurance', gst: '15', description: 'Business insurance, public liability, PI insurance' },
  { code: '3190', name: 'Bank Charges & Fees', type: 'expense', subtype: 'finance', gst: 'exempt', description: 'Bank account fees, transaction fees, merchant fees' },
  { code: '3200', name: 'Interest Expense', type: 'expense', subtype: 'finance', gst: 'exempt', description: 'Interest on business loans and overdrafts' },
  { code: '3210', name: 'Repairs & Maintenance', type: 'expense', subtype: 'maintenance', gst: '15', description: 'Maintenance of business premises and equipment' },
  { code: '3220', name: 'Computer Hardware & Equipment', type: 'expense', subtype: 'technology', gst: '15', description: 'Laptops, monitors, printers, phones (<$1,000)' },
  { code: '3230', name: 'Subscriptions & Memberships (NZ)', type: 'expense', subtype: 'admin', gst: '15', description: 'Industry body memberships, NZ subscriptions' },
  { code: '3240', name: 'Depreciation', type: 'expense', subtype: 'depreciation', gst: 'no_gst', description: 'Annual depreciation on fixed assets' },
  { code: '3250', name: 'Other Expenses', type: 'expense', subtype: 'other', gst: '15', description: 'Miscellaneous business expenses' },

  // ─── TRANSFERS / BALANCE SHEET ───────────────────────────────
  { code: '9000', name: 'Own Account Transfer', type: 'transfer', subtype: 'transfer', gst: 'no_gst', description: 'Transfer between own bank accounts' },
  { code: '9010', name: 'GST Payment / Refund (IRD)', type: 'transfer', subtype: 'tax', gst: 'no_gst', description: 'Net GST paid to or refunded from IRD' },
  { code: '9020', name: 'Income Tax Payment (IRD)', type: 'transfer', subtype: 'tax', gst: 'no_gst', description: 'Provisional or terminal income tax to IRD' },
  { code: '9030', name: 'PAYE / Employer Payroll (IRD)', type: 'transfer', subtype: 'tax', gst: 'no_gst', description: 'PAYE and employer deductions to IRD' },
  { code: '9040', name: 'Loan Repayment - Principal', type: 'transfer', subtype: 'loan', gst: 'no_gst', description: 'Repayment of loan principal (not interest)' },
  { code: '9050', name: "Owner's Drawings / Distributions", type: 'transfer', subtype: 'equity', gst: 'no_gst', description: 'Cash taken out by owner/shareholders' },
  { code: '9060', name: "Owner's Capital Contribution", type: 'transfer', subtype: 'equity', gst: 'no_gst', description: 'Cash put in by owner/shareholders' },
  { code: '9070', name: 'GST Excluded / Not Applicable', type: 'transfer', subtype: 'other', gst: 'no_gst', description: 'Private expenses, split-use items to be reviewed' },
];

// Fast lookup map
export const ACCOUNT_MAP = Object.fromEntries(ACCOUNTS.map((a) => [a.code, a]));

// GST labels for display
export const GST_LABELS = {
  '15': '15% GST',
  '0': 'Zero-rated (0%)',
  exempt: 'Exempt',
  no_gst: 'No GST',
};

export const GST_COLORS = {
  '15': 'badge-green',
  '0': 'badge-blue',
  exempt: 'badge-purple',
  no_gst: 'badge-gray',
};

export const CONFIDENCE_LABELS = {
  high: 'High',
  medium: 'Medium',
  low: 'Low — Review',
};
