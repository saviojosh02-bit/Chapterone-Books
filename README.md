# Chapterone Books

Private, invite-only finance workspace for Chapterone Academy. Built with Next.js 16 and Postgres, and ready for Vercel.

**Modules:** Sign-in (invites, password recovery, sign-out) · Dashboard · Revenue · Expenses (mapping queue, splits, accruals, card settlements, Razorpay fees, ledger) · Bank Overview · Bank Statements · Credit Card Statements · Monthly Reports (CSV export) · Settings.

## Deploy on Vercel (about 10 minutes)

1. Push this folder to a GitHub repo, then **Add New → Project** in Vercel and import it.
2. In the Vercel project, open **Storage → Create Database → Neon (Postgres)** and connect it. This sets `DATABASE_URL` automatically.
3. Add these environment variables:
   - `APP_URL`: your site URL, e.g. `https://books.chapterone.in`
   - `SETUP_TOKEN`: a long random string, used once to create the first admin
   - Optional, for invite and reset emails: `RESEND_API_KEY` and `EMAIL_FROM`
4. Deploy. The build runs `scripts/migrate.mjs` first, which creates or updates the tables. It's safe to run on every deploy.
5. Open `https://<your-site>/setup`, enter the `SETUP_TOKEN`, and create the first admin. Setup only works while no users exist. After that, remove `SETUP_TOKEN`.
6. Go to **Settings**, add your bank accounts and cards, then invite colleagues. If email isn't configured, the app shows each invite link so you can share it yourself.

Run locally: `npm install`, set `DATABASE_URL` in `.env.local`, run `npm run db:migrate`, then `npm run dev`.

## Changing the design

All styling is in `app/globals.css`. The variables at the top control the colours, sidebar width, radius and font. The layout pieces are:
- `components/Topbar.tsx`: logo, organisation name, quick action, user menu
- `components/Sidebar.tsx`: grouped navigation with icons
- `components/Icon.tsx`: icons

Page structure is in `app/(app)/*/page.tsx`. Logos are in `public/logo-navy.png` and `public/logo-white.png`.

## How the numbers work

- **Revenue** is entered by hand: one record per month × entity × business unit. A blank box means *Not entered*; 0 is an entered ₹0. Statement imports never change these figures.
- **Accrued operating expenses** come from mapped card charges, mapped bank withdrawals and recorded accruals, each counted in its accrual month.
- **Operating cash paid** counts payments by bank date: direct operating withdrawals, payments of accruals, card bills (the part linked to operating charges) and fees deducted at source.
- A card bill payment adds cash paid but never adds new expense, so card spend is never counted twice.
- Withdrawals are split into operating, non-operating, internal transfer and unmapped. A card bill's unlinked balance counts as unmapped.

The rules are in `db/schema.sql`, in the views `v_accrual_lines`, `v_cash_paid_lines` and `v_withdrawal_split`.

## Notes

- Spreadsheets are parsed in the browser with SheetJS. The version installed from npm (0.18.5) has published advisories. To use the patched build, run `npm i https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`.
- Every change is recorded in `audit_log`.

## Run it on your own computer

1. Install Node 20+ and PostgreSQL (or use any empty Postgres database, including a free Supabase one).
2. `cp .env.example .env.local` and fill in:
   - `DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/books`
   - `SHARED_LOGIN_EMAIL=chapteroneacademy@gmail.com`
   - `SHARED_LOGIN_HASH=` a bcrypt hash of the shared password: `node -e "console.log(require('bcryptjs').hashSync('YOUR PASSWORD',10))"` (run after `npm install`)
3. `createdb books` (skip for Supabase), then `npm install`.
4. `npm run dev`. The tables are created automatically on first start via `node scripts/migrate.mjs`; if not, run it once yourself.
5. Open http://localhost:3000 and sign in.
6. Optional: `psql "$DATABASE_URL" -f db/demo-revenue.sql` loads fictional revenue so the dashboard has something to show. Do not do this on the live database.
