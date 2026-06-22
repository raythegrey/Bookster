const ACCOUNTS_SUMMARY = [
  { code: '1000', name: 'Sales', type: 'income', gst: '15' },
  { code: '1010', name: 'Export Sales', type: 'income', gst: '0' },
  { code: '1020', name: 'Service Income', type: 'income', gst: '15' },
  { code: '1030', name: 'Other Income', type: 'income', gst: '15' },
  { code: '1040', name: 'Interest Received', type: 'income', gst: 'exempt' },
  { code: '1050', name: 'Commercial Rental Income', type: 'income', gst: '15' },
  { code: '1060', name: 'Residential Rental Income', type: 'income', gst: 'exempt' },
  { code: '2000', name: 'Cost of Goods Sold', type: 'cos', gst: '15' },
  { code: '2010', name: 'Direct Labour', type: 'cos', gst: 'no_gst' },
  { code: '2020', name: 'Freight & Courier (Purchases)', type: 'cos', gst: '15' },
  { code: '3000', name: 'Wages & Salaries', type: 'expense', gst: 'no_gst' },
  { code: '3010', name: 'ACC Levies', type: 'expense', gst: 'no_gst' },
  { code: '3020', name: 'KiwiSaver Employer Contributions', type: 'expense', gst: 'no_gst' },
  { code: '3030', name: 'Rent & Occupancy', type: 'expense', gst: '15' },
  { code: '3040', name: 'Power & Gas', type: 'expense', gst: '15' },
  { code: '3050', name: 'Telephone & Internet', type: 'expense', gst: '15' },
  { code: '3060', name: 'Office Supplies & Stationery', type: 'expense', gst: '15' },
  { code: '3070', name: 'Postage & Freight', type: 'expense', gst: '15' },
  { code: '3080', name: 'Accounting & Audit Fees', type: 'expense', gst: '15' },
  { code: '3090', name: 'Legal Fees', type: 'expense', gst: '15' },
  { code: '3100', name: 'Consulting Fees', type: 'expense', gst: '15' },
  { code: '3110', name: 'Marketing & Advertising', type: 'expense', gst: '15' },
  { code: '3120', name: 'Website & Software Subscriptions (NZ)', type: 'expense', gst: '15' },
  { code: '3130', name: 'Software Subscriptions (Overseas)', type: 'expense', gst: '0' },
  { code: '3140', name: 'Motor Vehicle - Fuel', type: 'expense', gst: '15' },
  { code: '3150', name: 'Motor Vehicle - Maintenance & WOF', type: 'expense', gst: '15' },
  { code: '3160', name: 'Travel & Accommodation', type: 'expense', gst: '15' },
  { code: '3170', name: 'Meals & Entertainment', type: 'expense', gst: '15' },
  { code: '3180', name: 'Insurance', type: 'expense', gst: '15' },
  { code: '3190', name: 'Bank Charges & Merchant Fees', type: 'expense', gst: 'exempt' },
  { code: '3200', name: 'Interest Expense', type: 'expense', gst: 'exempt' },
  { code: '3210', name: 'Repairs & Maintenance', type: 'expense', gst: '15' },
  { code: '3220', name: 'Computer Hardware & Equipment', type: 'expense', gst: '15' },
  { code: '3230', name: 'Subscriptions & Memberships (NZ)', type: 'expense', gst: '15' },
  { code: '3240', name: 'Depreciation', type: 'expense', gst: 'no_gst' },
  { code: '3250', name: 'Other Expenses', type: 'expense', gst: '15' },
  { code: '9000', name: 'Own Account Transfer', type: 'transfer', gst: 'no_gst' },
  { code: '9010', name: 'GST Payment / Refund (IRD)', type: 'transfer', gst: 'no_gst' },
  { code: '9020', name: 'Income Tax Payment (IRD)', type: 'transfer', gst: 'no_gst' },
  { code: '9030', name: 'PAYE Payment (IRD)', type: 'transfer', gst: 'no_gst' },
  { code: '9040', name: 'Loan Repayment - Principal', type: 'transfer', gst: 'no_gst' },
  { code: '9050', name: "Owner's Drawings / Distributions", type: 'transfer', gst: 'no_gst' },
];

const handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      },
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'ANTHROPIC_API_KEY environment variable not set. Please add it in your Netlify site settings under Environment Variables.' }),
    };
  }

  try {
    const { transactions, entity } = JSON.parse(event.body);

    if (!transactions || !Array.isArray(transactions) || transactions.length === 0) {
      return { statusCode: 400, body: JSON.stringify({ error: 'No transactions provided' }) };
    }

    const gstStatus = entity.isGstRegistered
      ? `GST registered (GST Number: ${entity.gstNumber || 'N/A'}), ${entity.gstBasis === 'invoice' ? 'Invoice Basis' : 'Payments Basis'}`
      : 'NOT GST registered';

    const businessType = {
      soletrader: 'Sole Trader',
      company: 'Limited Company',
      partnership: 'Partnership',
      trust: 'Trust',
    }[entity.businessType] || entity.businessType;

    const systemPrompt = `You are an expert New Zealand chartered accountant (CA) with 20+ years of experience in NZ tax, GST, and bookkeeping.

Analyse bank transactions for this business and categorise each one:
- Business Name: ${entity.name || 'Unknown'}
- Business Type: ${businessType}
- ${gstStatus}

NZ CHART OF ACCOUNTS (use these codes):
${ACCOUNTS_SUMMARY.map(a => `  ${a.code} - ${a.name} [GST: ${a.gst}]`).join('\n')}

NZ GST RULES:
- Standard rate: 15% — most local NZ goods and services
- Zero-rated (0%): exports, overseas-based digital services received by GST-registered businesses in certain circumstances, some food
- Exempt: residential rent, financial services (bank interest, insurance), donated goods sold by charities
- No GST (outside GST system): wages/PAYE, ACC levies, KiwiSaver, government taxes (income tax), loan principal repayments, owner drawings
- If business is NOT GST registered: ALL transactions should use "no_gst"

NZ-SPECIFIC PATTERNS TO RECOGNISE:
- "WAGES", "SALARY", "PAYROLL" → 3000 Wages & Salaries, no_gst
- "IRD", "INLAND REVENUE" + large round amount in filing months → 9010 GST Payment or 9030 PAYE or 9020 Income Tax (use context clues)
- "ACC " → 3010 ACC Levies, no_gst
- "KIWISAVER" → 3020 KiwiSaver, no_gst
- "ANZ BANK FEE", "ASB FEE", "WESTPAC", "BNZ FEE", "KIWIBANK FEE" → 3190 Bank Charges, exempt
- "MERIDIAN", "CONTACT ENERGY", "GENESIS", "VECTOR", "COUNTY POWER" → 3040 Power & Gas, 15%
- "VODAFONE", "SPARK", "ONE NZ", "2DEGREES", "SLINGSHOT", "ORCON" → 3050 Telephone & Internet, 15%
- "Z ENERGY", "BP", "CALTEX", "MOBIL", "GULL", "NPD" → 3140 Motor Vehicle Fuel, 15%
- "BUNNINGS", "MITRE 10", "PLACEMAKERS", "CARTERS" → 3210 Repairs & Maintenance, 15%
- "COUNTDOWN", "FOODSTUFFS", "PAK N SAVE", "NEW WORLD", "FOUR SQUARE" → 3170 Meals & Entertainment (if business), 15%
- "XERO", "MYOB", "RECKON" → 3120 Website & Software (NZ), 15%
- "ADOBE", "MICROSOFT", "GOOGLE", "DROPBOX", "ZOOM", "AMAZON", "CANVA", "SLACK", "GITHUB" → 3130 Software (Overseas), 0%
- "IAG", "VERO", "STATE", "AA INSURANCE", "TOWER INSURANCE" → 3180 Insurance, 15%
- Regular same-amount weekly/fortnightly payments to individuals → likely 3000 Wages, no_gst
- "TRANSFER", "TFR" between accounts → 9000 Own Account Transfer, no_gst
- "LOAN PAYMENT", "MORTGAGE PAYMENT" → 9040 Loan Principal, no_gst (note: interest portion would be 3200)
- "DRAWINGS", "DRAW" → 9050 Owner Drawings, no_gst

CONFIDENCE LEVELS:
- "high": Very clear pattern (bank fee, obvious wages, known utility company)
- "medium": Likely correct but could be something else
- "low": Uncertain, needs human review

You MUST respond with ONLY a valid JSON object — no text before or after it:
{
  "suggestions": [
    {
      "id": "transaction_id",
      "accountCode": "3000",
      "accountName": "Wages & Salaries",
      "gstRate": "no_gst",
      "confidence": "high",
      "reasoning": "Regular weekly payment matching NZ payroll pattern"
    }
  ]
}`;

    const userMessage = `Please categorise these ${transactions.length} NZ bank transactions:\n\n${JSON.stringify(
      transactions.map((t) => ({
        id: t.id,
        date: t.date,
        description: t.description,
        amount: t.amount,
      }))
    )}`;

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 4096,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      const errMsg = data?.error?.message || `Anthropic API error ${response.status}`;
      return {
        statusCode: 500,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({ error: errMsg }),
      };
    }

    const rawText = data.content?.[0]?.text || '';
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return {
        statusCode: 500,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({ error: 'AI returned unexpected format. Please try again.' }),
      };
    }

    const suggestions = JSON.parse(jsonMatch[0]);

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify(suggestions),
    };
  } catch (err) {
    console.error('Suggest function error:', err);
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ error: err.message || 'Internal server error' }),
    };
  }
};

module.exports = { handler };
