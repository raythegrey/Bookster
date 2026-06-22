# NZ AI Bookkeeping Assistant

An AI-powered bookkeeping web app built for New Zealand business owners — no accounting knowledge required.

Built with **React + Vite**, deployed on **Netlify**, powered by **Claude (Anthropic)**.

---

## Features

- **Entity setup** — business name, GST number, filing frequency, and GST basis
- **CSV bank import** — drag-and-drop CSV upload with auto-detection of NZ bank formats (ANZ, ASB, BNZ, Westpac, Kiwibank)
- **AI transaction coding** — Claude analyses each transaction and suggests the account code and GST rate, with a confidence level and reasoning
- **Client confirmation** — suggestions are never applied automatically; the client reviews and confirms each one
- **GST returns** — auto-calculates Boxes 5, 6, 8, 9, 11, 12 from confirmed transactions
- **Management accounts** — monthly P&L with GST-exclusive figures
- **Annual accounts** — full-year income statement and balance sheet summary

---

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or higher
- [Netlify CLI](https://docs.netlify.com/cli/get-started/) (`npm install -g netlify-cli`)
- An [Anthropic API key](https://console.anthropic.com/)

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Set your API key
cp .env.example .env
# Then edit .env and add your key:
# ANTHROPIC_API_KEY=sk-ant-...

# 3. Start the dev server with Netlify Functions
netlify dev
```

Open [http://localhost:8888](http://localhost:8888)

> **Note:** Use `netlify dev` (not `npm run dev`) so the Netlify Functions backend starts alongside the frontend.

---

## Deploying to Netlify

### Option A — Netlify CLI (recommended)

```bash
# One-time login
netlify login

# Deploy (builds and deploys)
netlify deploy --build --prod
```

When prompted, set the environment variable in the Netlify dashboard (see below).

### Option B — Git + Netlify Dashboard

1. Push this repo to GitHub/GitLab
2. In the [Netlify dashboard](https://app.netlify.com/), click **Add new site → Import an existing project**
3. Connect your repo
4. Build settings are pre-configured in `netlify.toml` — no changes needed
5. Set the environment variable (see below)
6. Click **Deploy site**

### Setting the API Key

In the Netlify dashboard:

1. Go to **Site configuration → Environment variables**
2. Add a new variable:
   - **Key:** `ANTHROPIC_API_KEY`
   - **Value:** your Anthropic API key (`sk-ant-...`)
3. Redeploy the site

---

## Project Structure

```
nz-bookkeeping/
├── index.html
├── package.json
├── vite.config.js               # Vite config — proxies /api/* to Netlify Functions
├── netlify.toml                 # Build + redirect config for Netlify
├── .env.example                 # Copy to .env for local dev
│
├── netlify/
│   └── functions/
│       └── suggest.js           # AI function — calls Claude API to code transactions
│
└── src/
    ├── main.jsx
    ├── App.jsx                  # Main app — step routing + localStorage state
    ├── index.css                # All styles (custom properties, NZ palette)
    │
    ├── data/
    │   └── accounts.js          # NZ chart of accounts (codes 1000–9070)
    │
    └── components/
        ├── EntitySetup.jsx      # Step 1 — entity details, GST settings
        ├── BankImport.jsx       # Step 2 — CSV upload, column mapping
        ├── TransactionReview.jsx # Step 3 — AI suggestions, confirm/edit/exclude
        └── Reports.jsx          # Step 4 — GST return, P&L, annual accounts
```

---

## How It Works

### Step 1 — Entity Setup
Enter your business name, entity type, GST number (if registered), GST filing frequency (monthly / 2-monthly / 6-monthly), GST basis (invoice or payments), and financial year end.

### Step 2 — Bank Import
Upload a CSV file exported from your NZ bank. The app auto-detects common column names from ANZ, ASB, BNZ, Westpac, and Kiwibank. You can manually map columns if needed. A sample dataset is provided for testing.

### Step 3 — Transaction Review
Click **Analyse with AI** to send transactions to Claude for coding. Each transaction gets:
- A suggested **account code** from the NZ chart of accounts
- A suggested **GST rate** (15%, 0%, exempt, or No GST)
- A **confidence level** (high / medium / low)
- A **reasoning note** explaining the suggestion

You then review each suggestion and either confirm, edit, or exclude the transaction. Nothing is reconciled without your explicit confirmation.

### Step 4 — Reports
Generate reports from confirmed transactions:
- **GST Return** — select a period, view IRD box numbers and amounts
- **Income Statement** — monthly P&L with GST-exclusive figures, grouped by account type
- **Annual Accounts** — full-year income statement and simplified balance sheet

---

## NZ Tax Notes

- GST output tax is calculated as 3/23 of GST-inclusive income (the tax fraction for 15% GST)
- GST input tax is calculated as 3/23 of GST-inclusive expenses
- All P&L figures are shown GST-exclusive
- Financial year defaults to 31 March (standard NZ balance date)
- ACC levies and KiwiSaver employer contributions are coded as No GST
- IRD payments (GST, PAYE, income tax) are coded as No GST transfers

> **Disclaimer:** This app is a bookkeeping aid only. The GST return figures are calculated from bank transactions and AI suggestions — they should be reviewed by a qualified accountant or tax agent before filing with IRD.

---

## Customisation

### Chart of Accounts
Edit `src/data/accounts.js` to add, remove, or rename accounts to suit your business.

### AI Prompt
Edit the system prompt in `netlify/functions/suggest.js` to tune how Claude codes transactions — for example, to add industry-specific rules or payee patterns.

### Styling
All styles use CSS custom properties defined at the top of `src/index.css`. Change the colour palette by editing the `:root` variables.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite |
| Backend | Netlify Functions (Node.js) |
| AI | Anthropic Claude claude-sonnet-4-6 |
| CSV parsing | PapaParse |
| Date handling | date-fns |
| State persistence | localStorage |
| Deployment | Netlify |

---

## Licence

MIT
