-- Chapterone Books schema. Idempotent: safe to run on every deploy.
-- Amount sign conventions:
--   bank_transactions.amount : + deposit, - withdrawal (as on the statement)
--   card_transactions.amount : always positive; txn_type says purchase / refund / payment
--   allocations.amount       : + expense, - expense reduction (card refunds)

CREATE TABLE IF NOT EXISTS users (
  id            serial PRIMARY KEY,
  email         text NOT NULL UNIQUE,
  name          text NOT NULL DEFAULT '',
  password_hash text NOT NULL,
  role          text NOT NULL DEFAULT 'member' CHECK (role IN ('admin','member')),
  active        boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id    int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS invites (
  token_hash text PRIMARY KEY,
  email      text NOT NULL,
  name       text NOT NULL DEFAULT '',
  role       text NOT NULL DEFAULT 'member',
  invited_by int REFERENCES users(id),
  expires_at timestamptz NOT NULL,
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS password_resets (
  token_hash text PRIMARY KEY,
  user_id    int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  used_at    timestamptz
);

-- Reference data -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS entities (
  id serial PRIMARY KEY, name text NOT NULL UNIQUE, short_name text NOT NULL DEFAULT '', sort int NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS business_units (
  id serial PRIMARY KEY, name text NOT NULL UNIQUE, active boolean NOT NULL DEFAULT true, sort int NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS departments (
  id serial PRIMARY KEY, name text NOT NULL UNIQUE, active boolean NOT NULL DEFAULT true, sort int NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS expense_categories (
  id serial PRIMARY KEY, name text NOT NULL UNIQUE, active boolean NOT NULL DEFAULT true, sort int NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS bank_accounts (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  bank text NOT NULL DEFAULT '',
  last4 text NOT NULL DEFAULT '',
  entity_id int NOT NULL REFERENCES entities(id),
  active boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS card_accounts (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  issuer text NOT NULL DEFAULT '',
  last4 text NOT NULL DEFAULT '',
  entity_id int NOT NULL REFERENCES entities(id),
  active boolean NOT NULL DEFAULT true
);

-- Revenue (manual monthly totals) -----------------------------------------
-- One record per month + entity + business unit. NULL = "Not entered"; 0 = entered ₹0.
CREATE TABLE IF NOT EXISTS revenue_entries (
  id serial PRIMARY KEY,
  month date NOT NULL CHECK (extract(day FROM month) = 1),
  entity_id int NOT NULL REFERENCES entities(id),
  bu_id int NOT NULL REFERENCES business_units(id),
  invoices_raised numeric(14,2),
  cash_received numeric(14,2),
  billing_target numeric(14,2),
  collection_target numeric(14,2),
  notes text NOT NULL DEFAULT '',
  updated_by int REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (month, entity_id, bu_id)
);

-- Statement imports ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS statement_imports (
  id serial PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('bank','card')),
  bank_account_id int REFERENCES bank_accounts(id),
  card_account_id int REFERENCES card_accounts(id),
  filename text NOT NULL,
  column_map jsonb NOT NULL DEFAULT '{}',
  rows_total int NOT NULL DEFAULT 0,
  rows_imported int NOT NULL DEFAULT 0,
  rows_skipped int NOT NULL DEFAULT 0,
  rows_duplicate int NOT NULL DEFAULT 0,
  imported_by int REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bank_transactions (
  id serial PRIMARY KEY,
  bank_account_id int NOT NULL REFERENCES bank_accounts(id),
  import_id int REFERENCES statement_imports(id) ON DELETE CASCADE,
  source_row int,
  txn_date date NOT NULL,
  orig_date text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  reference text NOT NULL DEFAULT '',
  orig_amount text NOT NULL DEFAULT '',
  amount numeric(14,2) NOT NULL,
  raw jsonb NOT NULL DEFAULT '{}',
  dedupe_key text NOT NULL,
  -- withdrawals: operating_expense | accrual_payment | card_settlement | non_operating | internal_transfer
  -- deposits:    operating_income | non_operating_income | internal_transfer
  -- NULL = awaiting mapping
  category text,
  notes text NOT NULL DEFAULT '',
  mapped_by int REFERENCES users(id),
  mapped_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bank_txn_date_idx ON bank_transactions (txn_date);
CREATE INDEX IF NOT EXISTS bank_txn_dedupe_idx ON bank_transactions (bank_account_id, dedupe_key);

CREATE TABLE IF NOT EXISTS card_transactions (
  id serial PRIMARY KEY,
  card_account_id int NOT NULL REFERENCES card_accounts(id),
  import_id int REFERENCES statement_imports(id) ON DELETE CASCADE,
  source_row int,
  txn_date date NOT NULL,
  orig_date text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  reference text NOT NULL DEFAULT '',
  orig_amount text NOT NULL DEFAULT '',
  amount numeric(14,2) NOT NULL CHECK (amount >= 0),
  txn_type text NOT NULL CHECK (txn_type IN ('purchase','refund','payment')),
  raw jsonb NOT NULL DEFAULT '{}',
  dedupe_key text NOT NULL,
  category text CHECK (category IN ('operating','non_operating')), -- NULL = awaiting mapping (purchases/refunds)
  notes text NOT NULL DEFAULT '',
  mapped_by int REFERENCES users(id),
  mapped_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS card_txn_date_idx ON card_transactions (txn_date);
CREATE INDEX IF NOT EXISTS card_txn_dedupe_idx ON card_transactions (card_account_id, dedupe_key);

-- Accrued expenses recorded before payment ------------------------------------
CREATE TABLE IF NOT EXISTS accrued_expenses (
  id serial PRIMARY KEY,
  entity_id int NOT NULL REFERENCES entities(id),
  vendor text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  accrual_month date NOT NULL CHECK (extract(day FROM accrual_month) = 1),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  -- bank: settled by linking bank withdrawals; deducted: netted at source (e.g. Razorpay fee) on paid_date
  paid_via text NOT NULL DEFAULT 'bank' CHECK (paid_via IN ('bank','deducted')),
  paid_date date,
  notes text NOT NULL DEFAULT '',
  created_by int REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Expense allocations (mapping + splits). Exactly one source.
CREATE TABLE IF NOT EXISTS allocations (
  id serial PRIMARY KEY,
  bank_txn_id int REFERENCES bank_transactions(id) ON DELETE CASCADE,
  card_txn_id int REFERENCES card_transactions(id) ON DELETE CASCADE,
  accrued_expense_id int REFERENCES accrued_expenses(id) ON DELETE CASCADE,
  bu_id int NOT NULL REFERENCES business_units(id),
  department_id int REFERENCES departments(id),
  category_id int NOT NULL REFERENCES expense_categories(id),
  accrual_month date NOT NULL CHECK (extract(day FROM accrual_month) = 1),
  amount numeric(14,2) NOT NULL,
  memo text NOT NULL DEFAULT '',
  CHECK (num_nonnulls(bank_txn_id, card_txn_id, accrued_expense_id) = 1)
);
CREATE INDEX IF NOT EXISTS alloc_month_idx ON allocations (accrual_month);

-- Bank withdrawal paying an accrued expense
CREATE TABLE IF NOT EXISTS accrual_payments (
  id serial PRIMARY KEY,
  bank_txn_id int NOT NULL REFERENCES bank_transactions(id) ON DELETE CASCADE,
  accrued_expense_id int NOT NULL REFERENCES accrued_expenses(id) ON DELETE CASCADE,
  amount numeric(14,2) NOT NULL CHECK (amount > 0)
);

-- Bank withdrawal settling card charges (full or partial). Amount is signed like the
-- card charge's effect on the bill: + purchase, - refund.
CREATE TABLE IF NOT EXISTS card_settlements (
  id serial PRIMARY KEY,
  bank_txn_id int NOT NULL REFERENCES bank_transactions(id) ON DELETE CASCADE,
  card_txn_id int NOT NULL REFERENCES card_transactions(id) ON DELETE CASCADE,
  amount numeric(14,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id bigserial PRIMARY KEY,
  user_id int REFERENCES users(id),
  action text NOT NULL,
  detail jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Views ------------------------------------------------------------------------
-- Every accrued operating expense line, by accrual month.
CREATE OR REPLACE VIEW v_accrual_lines AS
SELECT a.id AS allocation_id, a.accrual_month, a.bu_id, a.department_id, a.category_id, a.amount, a.memo,
       CASE WHEN a.bank_txn_id IS NOT NULL THEN 'bank'
            WHEN a.card_txn_id IS NOT NULL THEN 'card' ELSE 'accrual' END AS source,
       coalesce(a.bank_txn_id, a.card_txn_id, a.accrued_expense_id) AS source_id,
       coalesce(ba.entity_id, ca.entity_id, ae.entity_id) AS entity_id,
       bt.bank_account_id, ct.card_account_id,
       coalesce(bt.txn_date, ct.txn_date, ae.accrual_month) AS source_date,
       coalesce(bt.description, ct.description, nullif(ae.vendor || ' — ' || ae.description, ' — ')) AS description
FROM allocations a
LEFT JOIN bank_transactions bt ON bt.id = a.bank_txn_id
LEFT JOIN bank_accounts ba ON ba.id = bt.bank_account_id
LEFT JOIN card_transactions ct ON ct.id = a.card_txn_id
LEFT JOIN card_accounts ca ON ca.id = ct.card_account_id
LEFT JOIN accrued_expenses ae ON ae.id = a.accrued_expense_id
WHERE (a.bank_txn_id IS NULL OR bt.category = 'operating_expense')
  AND (a.card_txn_id IS NULL OR ct.category = 'operating');

-- Every operating cash payment line, by payment date, attributed to BU/dept/category
-- in proportion to the allocations of what was paid.
CREATE OR REPLACE VIEW v_cash_paid_lines AS
-- 1. direct operating withdrawals
SELECT bt.txn_date AS paid_date, bt.bank_account_id, ba.entity_id, a.bu_id, a.department_id, a.category_id,
       a.amount, 'direct'::text AS kind, bt.id AS bank_txn_id, bt.description
FROM allocations a
JOIN bank_transactions bt ON bt.id = a.bank_txn_id AND bt.category = 'operating_expense'
JOIN bank_accounts ba ON ba.id = bt.bank_account_id
UNION ALL
-- 2. withdrawals paying accrued expenses
SELECT bt.txn_date, bt.bank_account_id, ba.entity_id, a.bu_id, a.department_id, a.category_id,
       round(ap.amount * a.amount / ae.amount, 2), 'accrual_payment', bt.id, bt.description
FROM accrual_payments ap
JOIN bank_transactions bt ON bt.id = ap.bank_txn_id AND bt.category = 'accrual_payment'
JOIN bank_accounts ba ON ba.id = bt.bank_account_id
JOIN accrued_expenses ae ON ae.id = ap.accrued_expense_id
JOIN allocations a ON a.accrued_expense_id = ae.id
UNION ALL
-- 3. card bill settlements, portion linked to operating card charges
SELECT bt.txn_date, bt.bank_account_id, ba.entity_id, a.bu_id, a.department_id, a.category_id,
       round(cs.amount * a.amount / (CASE WHEN ct.txn_type = 'refund' THEN -ct.amount ELSE ct.amount END), 2),
       'card_settlement', bt.id, bt.description
FROM card_settlements cs
JOIN bank_transactions bt ON bt.id = cs.bank_txn_id AND bt.category = 'card_settlement'
JOIN bank_accounts ba ON ba.id = bt.bank_account_id
JOIN card_transactions ct ON ct.id = cs.card_txn_id AND ct.category = 'operating' AND ct.amount <> 0
JOIN allocations a ON a.card_txn_id = ct.id
UNION ALL
-- 4. accrued expenses deducted at source (e.g. Razorpay fees netted from settlements)
SELECT ae.paid_date, NULL::int, ae.entity_id, a.bu_id, a.department_id, a.category_id,
       a.amount, 'deducted', NULL::int, ae.vendor || ' — ' || ae.description
FROM accrued_expenses ae
JOIN allocations a ON a.accrued_expense_id = ae.id
WHERE ae.paid_via = 'deducted' AND ae.paid_date IS NOT NULL;

-- Each withdrawal split into operating / non-operating / internal / unmapped.
CREATE OR REPLACE VIEW v_withdrawal_split AS
WITH s AS (
  SELECT cs.bank_txn_id,
         sum(cs.amount) FILTER (WHERE ct.category = 'operating') AS op,
         sum(cs.amount) FILTER (WHERE ct.category = 'non_operating') AS nonop,
         sum(cs.amount) FILTER (WHERE ct.category IS NULL) AS unm,
         sum(cs.amount) AS linked
  FROM card_settlements cs JOIN card_transactions ct ON ct.id = cs.card_txn_id
  GROUP BY cs.bank_txn_id
)
SELECT bt.id AS bank_txn_id, bt.bank_account_id, ba.entity_id, bt.txn_date, -bt.amount AS outflow, bt.category,
  CASE WHEN bt.category IN ('operating_expense','accrual_payment') THEN -bt.amount
       WHEN bt.category = 'card_settlement' THEN coalesce(s.op,0) ELSE 0 END AS operating,
  CASE WHEN bt.category = 'non_operating' THEN -bt.amount
       WHEN bt.category = 'card_settlement' THEN coalesce(s.nonop,0) ELSE 0 END AS non_operating,
  CASE WHEN bt.category = 'internal_transfer' THEN -bt.amount ELSE 0 END AS internal_transfer,
  CASE WHEN bt.category IS NULL THEN -bt.amount
       WHEN bt.category = 'card_settlement' THEN coalesce(s.unm,0) + (-bt.amount - coalesce(s.linked,0)) ELSE 0 END AS unmapped
FROM bank_transactions bt
JOIN bank_accounts ba ON ba.id = bt.bank_account_id
LEFT JOIN s ON s.bank_txn_id = bt.id
WHERE bt.amount < 0;

-- Seed reference data (only inserts what is missing) -------------------------------
-- Display names (Dec 2026): rename in place so existing records keep their links.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES ('entities','Chapterone LLP','Chapterone Academy LLP'),
      ('entities','Chapterone Sole Proprietorship','Chapterone Academy Sole Proprietorship'),
      ('business_units','Chapterone','Chapterone Academy'), ('business_units','Connectadot','Connectadot Learning'),
      ('business_units','Artico','Artico The School'), ('business_units','Clefverse','Clef Music Learning')) v(t, o, n) LOOP
    IF to_regclass('public.' || r.t) IS NOT NULL THEN
      EXECUTE format('UPDATE %I SET name = $1 WHERE name = $2 AND NOT EXISTS (SELECT 1 FROM %I WHERE name = $1)', r.t, r.t) USING r.n, r.o;
    END IF;
  END LOOP;
END $$;

INSERT INTO entities (name, short_name, sort) VALUES
  ('Chapterone Academy LLP','LLP',1), ('Chapterone Academy Sole Proprietorship','Sole Prop',2)
ON CONFLICT (name) DO NOTHING;

INSERT INTO business_units (name, sort) VALUES
  ('Chapterone Academy',1),('Connectadot Learning',2),('Artico The School',3),('Clef Music Learning',4),('Pitone',5)
ON CONFLICT (name) DO NOTHING;

-- Revenue verticals: Chapterone Academy is the parent company and does not bill, so it is not a revenue business unit.
ALTER TABLE business_units ADD COLUMN IF NOT EXISTS earns_revenue boolean NOT NULL DEFAULT true;
UPDATE business_units SET earns_revenue = false WHERE name IN ('Chapterone', 'Chapterone Academy') AND earns_revenue;

INSERT INTO departments (name, sort) VALUES
  ('Tutor Cost',1),('Core Team',2),('Tech',3),('Ads',4),('Marketing',5),('Sales',6),
  ('Operations',7),('Finance',8),('HR',9),('Administration',10),('R&D',11),('Internal Expense',12),('Other',13)
ON CONFLICT (name) DO NOTHING;

INSERT INTO expense_categories (name, sort) VALUES
  ('Payroll Payment',1),('Meta Advertising',2),('Google Advertising',3),('Zoho Subscription',4),
  ('ChatGPT Subscription',5),('Claude Subscription',6),('Microsoft Subscription',7),('WATI Subscription',8),
  ('Software / CRM Tool',9),('Software / Hosting',10),('AI API / Tools',11),('Professional Fees',12),
  ('Shoot Production',13),('Research Material',14),('Food & Refreshments',15),('Fuel & Travel',16),
  ('Travel / Accommodation',17),('Mobile Recharge',18),('Card Fees',19),('Card GST Charges',20),
  ('Foreign Currency Card Fee',21),('Payment Processing Fees',22),('Tax',23),('TDS Payment',24),
  ('RCM Amount',25),('Statutory Compliance',26),('Donation',27),('Miscellaneous Expense',28)
ON CONFLICT (name) DO NOTHING;


-- Banking · Expenses · Payroll (manual mapping workspace) ------------------------
-- One row per bank statement line. Mapping lives in fin_bank_map (one JSON document per withdrawal).
CREATE TABLE IF NOT EXISTS fin_bank (
  id serial PRIMARY KEY,
  account text NOT NULL DEFAULT 'FED-6093',
  d date NOT NULL,
  p text NOT NULL DEFAULT '',
  t text NOT NULL DEFAULT '',
  ref text NOT NULL DEFAULT '',
  wd numeric(14,2) NOT NULL DEFAULT 0,
  dep numeric(14,2) NOT NULL DEFAULT 0,
  bal numeric(14,2),
  dedupe text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fin_bank_d_idx ON fin_bank (d, id);
CREATE TABLE IF NOT EXISTS fin_bank_map (
  bank_id int PRIMARY KEY REFERENCES fin_bank(id) ON DELETE CASCADE,
  data jsonb NOT NULL,
  updated_by int REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Credit card transactions. data holds the mapping: bu, dept, cat, am (accrual month), note.
CREATE TABLE IF NOT EXISTS fin_card (
  id text PRIMARY KEY,
  d date NOT NULL,
  p text NOT NULL DEFAULT '',
  dr numeric(14,2) NOT NULL DEFAULT 0,
  cr numeric(14,2) NOT NULL DEFAULT 0,
  grp text NOT NULL DEFAULT '',
  paid int REFERENCES fin_bank(id) ON DELETE SET NULL,
  data jsonb NOT NULL DEFAULT '{}',
  dedupe text NOT NULL UNIQUE,
  updated_by int REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Payroll register: one payslip per employee per month. data holds every register column
-- plus split, remarks, advance recovery and the "not considered" flag.
CREATE TABLE IF NOT EXISTS fin_payslip (
  id text PRIMARY KEY,
  fy text NOT NULL,
  m text NOT NULL,
  sid text NOT NULL,
  name text NOT NULL DEFAULT '',
  bank int REFERENCES fin_bank(id) ON DELETE SET NULL,
  data jsonb NOT NULL DEFAULT '{}',
  updated_by int REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fin_payslip_m_idx ON fin_payslip (m);


-- Payroll rule master, per-employee payroll configuration (the current pay agreement) and the monthly payroll entry.
CREATE TABLE IF NOT EXISTS pay_rule (
  designation text PRIMARY KEY, code text NOT NULL DEFAULT '', guidance text NOT NULL DEFAULT '', basis text NOT NULL DEFAULT '',
  base_pay numeric(12,2), hra numeric(8,4) NOT NULL DEFAULT 0, sa numeric(8,4) NOT NULL DEFAULT 0, na numeric(8,4) NOT NULL DEFAULT 0,
  tds_app boolean NOT NULL DEFAULT false, tds_pct numeric(8,4) NOT NULL DEFAULT 0, tds_basis text NOT NULL DEFAULT '',
  ret_app boolean NOT NULL DEFAULT false, ret_pct numeric(8,4) NOT NULL DEFAULT 0, ret_basis text NOT NULL DEFAULT '',
  epf numeric(12,2) NOT NULL DEFAULT 0, erpf numeric(12,2) NOT NULL DEFAULT 0, pt numeric(12,2) NOT NULL DEFAULT 0, lwf numeric(12,2) NOT NULL DEFAULT 0,
  source text NOT NULL DEFAULT '', notes text NOT NULL DEFAULT '', sort serial
);
CREATE TABLE IF NOT EXISTS pay_conf (
  sid text PRIMARY KEY, structure text NOT NULL DEFAULT '', basis text NOT NULL DEFAULT '', base numeric(12,2), fixed_gross numeric(12,2),
  eff date NOT NULL DEFAULT '2026-08-01', updated_at timestamptz NOT NULL DEFAULT now(), updated_by int REFERENCES users(id)
);
-- Pay policies (handbook structures). Each role points to a policy; a person may override it. HRA/SA/NA left empty use the role's rule values.
CREATE TABLE IF NOT EXISTS pay_policy (
  name text PRIMARY KEY, structure text NOT NULL, hra numeric(8,4), sa numeric(8,4), na numeric(8,4), notes text NOT NULL DEFAULT '', active boolean NOT NULL DEFAULT true, sort serial
);
INSERT INTO pay_policy (name, structure, notes) VALUES
 ('Handbook CTC','Handbook CTC','Employees on the CTC handbook: gross = base pay plus HRA, special and network allowance from the role rule; retention is a CTC provision.'),
 ('Fixed Monthly Gross','Fixed Monthly Gross','Fixed monthly gross agreed for the role or person, under the handbook.'),
 ('Variable / Rate','Variable / Rate','Common structure for part-time and rate-based pay: gross is the monthly calculation total.'),
 ('Variable / Commission','Variable / Commission','Commission-based pay: gross is the monthly calculation total.'),
 ('Custom / Review','Custom / Review','Needs manual review each month.')
ON CONFLICT (name) DO NOTHING;
ALTER TABLE pay_rule ADD COLUMN IF NOT EXISTS policy text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS pay_entry (
  month text NOT NULL, sid text NOT NULL, status text NOT NULL DEFAULT 'Draft', pay_status text NOT NULL DEFAULT 'Pending',
  data jsonb NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now(), updated_by int REFERENCES users(id),
  PRIMARY KEY (month, sid)
);
INSERT INTO pay_rule (code,designation,guidance,basis,base_pay,hra,sa,na,tds_app,tds_pct,tds_basis,ret_app,ret_pct,ret_basis,epf,erpf,pt,lwf,source,notes) VALUES
('FT TUTOR','Full Time Tutor','Employee','Monthly',16000,0.15,0.36,0.035,false,0,'',true,0.08,'Base Pay',0,0,0,50,'CTC Handbook',''),
('JAO','Junior Academic Officer','Employee','Monthly',17600,0.15,0.36,0.035,false,0,'',true,0.08,'Base Pay',0,0,0,50,'CTC Handbook',''),
('AO','Academic Officer','Employee','Monthly',18000,0.2,0.4,0.0667,false,0,'',false,0,'Base Pay',2160,2160,0,50,'CTC Handbook',''),
('SAO','Senior Academic Officer','Employee','Monthly',20340,0.2,0.4,0.0667,false,0,'',false,0,'Base Pay',2440.8,2440.8,0,50,'CTC Handbook',''),
('CAO','Chief Academic Officer','Employee','Monthly',25500,0.2,0.4,0.0667,false,0,'',false,0,'Base Pay',3060,3060,0,50,'CTC Handbook',''),
('PT TUTOR','Part Time Tutor','Contractor / Employee','Per Class / Rate',NULL,0,0,0,true,0.01,'Gross / Eligible Pay',true,0.04,'Gross / Eligible Pay',0,0,0,0,'Internal Finance Rule',''),
('PT TUTOR','Part Timer','Contractor / Employee','Per Class / Rate',NULL,0,0,0,true,0.01,'Gross / Eligible Pay',true,0.04,'Gross / Eligible Pay',0,0,0,0,'Internal Finance Rule',''),
('PT TUTOR','Part Time','Contractor / Employee','Per Class / Rate',NULL,0,0,0,true,0.01,'Gross / Eligible Pay',false,0,'',0,0,0,0,'Internal Finance Rule',''),
('CEO TDS','Chief Executive Officer','Partner / Employee','Monthly',NULL,0,0,0,true,0.1,'Gross / Eligible Payroll Amount',false,0,'',0,0,0,0,'Internal Finance Rule',''),
('INTERNAL','Chief Operating Officer','Employee','Monthly',NULL,0,0,0,false,0,'',false,0,'',0,0,0,0,'Internal Finance Rule',''),
('INTERNAL','Chief Finance Officer','Employee','Monthly',NULL,0,0,0,false,0,'',false,0,'',0,0,0,0,'Internal Finance Rule',''),
('INTERNAL','Chief Technical officer','Employee','Monthly',NULL,0,0,0,false,0,'',false,0,'',0,0,0,0,'Internal Finance Rule',''),
('INTERNAL','Sales','Employee','Per Class / Rate',NULL,0,0,0,true,0.01,'Gross / Eligible Pay',false,0,'',0,0,0,0,'Internal Finance Rule',''),
('INTERNAL','Marketing','Employee','Per Class / Rate',NULL,0,0,0,true,0.01,'Gross / Eligible Pay',false,0,'',0,0,0,0,'Internal Finance Rule',''),
('INTERNAL','Technical','Employee','Per Class / Rate',NULL,0,0,0,true,0.01,'Gross / Eligible Pay',false,0,'',0,0,0,0,'Internal Finance Rule',''),
('INTERNAL','Operations','Partner / Employee','Per Class / Rate',NULL,0,0,0,true,0,'Gross / Eligible Pay',false,0,'',0,0,0,0,'Internal Finance Rule',''),
('JAO 2','Junior Academic Officer PT','Contractor / Employee','Per Class / Rate',NULL,0,0,0,true,0.01,'Gross / Eligible Pay',true,0.04,'Gross / Eligible Pay',0,0,0,0,'Internal Finance Rule',''),
('FT TUTOR','Full Time Tutor PF','Employee','Monthly',14899.71,0.15,0.36,0.035,false,0,'',true,0.08,'Base Pay',0,0,0,50,'CTC Handbook',''),
('FT TUTOR','Full Time Probation','Employee','Per Class / Rate',10000,0,0,0,false,0,'',false,0,'',0,0,0,50,'CTC Handbook',''),
('INTERNAL','Technical Head','Employee','Per Class / Rate',NULL,0,0,0,true,0,'Gross / Eligible Pay',false,0,'',0,0,0,0,'Internal Finance Rule','')
ON CONFLICT (designation) DO NOTHING;
UPDATE pay_rule SET policy = CASE designation
  WHEN 'Full Time Tutor' THEN 'Handbook CTC' WHEN 'Junior Academic Officer' THEN 'Handbook CTC' WHEN 'Academic Officer' THEN 'Handbook CTC' WHEN 'Senior Academic Officer' THEN 'Handbook CTC'
  WHEN 'Chief Academic Officer' THEN 'Handbook CTC' WHEN 'Full Time Tutor PF' THEN 'Handbook CTC'
  WHEN 'Chief Executive Officer' THEN 'Fixed Monthly Gross' WHEN 'Chief Operating Officer' THEN 'Fixed Monthly Gross' WHEN 'Chief Finance Officer' THEN 'Fixed Monthly Gross' WHEN 'Chief Technical officer' THEN 'Fixed Monthly Gross'
  WHEN 'Marketing' THEN 'Fixed Monthly Gross' WHEN 'Technical' THEN 'Fixed Monthly Gross' WHEN 'Technical Head' THEN 'Fixed Monthly Gross'
  WHEN 'Sales' THEN 'Variable / Commission'
  ELSE 'Variable / Rate' END WHERE policy = '';

-- Projects (the Projects workspace). pay_loc.project holds the project a work location belongs to; payroll work allocation becomes project cost through it.
CREATE TABLE IF NOT EXISTS project (
  name text PRIMARY KEY, notes text NOT NULL DEFAULT '', active boolean NOT NULL DEFAULT true, sort serial, created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO project (name) VALUES ('NAPLAN'),('EQAO'),('OSSLT'),('ATAR'),('English Course') ON CONFLICT (name) DO NOTHING;

-- Security: when hosted on Supabase, the public anon/authenticated roles can reach the
-- public schema through the Data API. Enable RLS (no policies = no access) and revoke grants.
-- The app connects as the table owner, which is unaffected.
DO $$
DECLARE t record;
BEGIN
  -- Only touch tables that still need it: ALTER TABLE takes an exclusive lock that would
  -- otherwise queue behind live requests on every deploy.
  FOR t IN SELECT c.relname AS tablename FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM authenticated';
  END IF;
END $$;

-- Extra choices added from the mapping screens (e.g. new expense categories).
CREATE TABLE IF NOT EXISTS fin_option (
  kind text NOT NULL,
  name text NOT NULL,
  sort serial,
  PRIMARY KEY (kind, name)
);

-- Free-text important remarks shown at the top of each workspace page.
CREATE TABLE IF NOT EXISTS fin_note (
  page text PRIMARY KEY,
  body text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Import history: every upload is recorded so a whole import can be deleted again.
CREATE TABLE IF NOT EXISTS fin_import (
  id serial PRIMARY KEY,
  kind text NOT NULL,
  filename text NOT NULL DEFAULT '',
  summary text NOT NULL DEFAULT '',
  imported_by int,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE fin_bank ADD COLUMN IF NOT EXISTS batch int;
ALTER TABLE fin_card ADD COLUMN IF NOT EXISTS batch int;
ALTER TABLE fin_card ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE fin_payslip ADD COLUMN IF NOT EXISTS batch int;
ALTER TABLE fin_payslip ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

-- Facebook (Meta) wallet: one row per month with Meta's spend and how it is split by vertical and department.
CREATE TABLE IF NOT EXISTS fin_meta_month (
  m text PRIMARY KEY,
  rate numeric NOT NULL DEFAULT 18,
  spend numeric NOT NULL DEFAULT 0,
  gst numeric,
  rows jsonb NOT NULL DEFAULT '[]',
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Revenue imports: Zoho Books files (accrual and cash) per month + entity. The total is read from the
-- files; the vertical split is typed by an admin and mirrored into revenue_entries once it tallies.
CREATE TABLE IF NOT EXISTS revenue_imports (
  id serial PRIMARY KEY,
  month date NOT NULL CHECK (extract(day FROM month) = 1),
  entity_id int NOT NULL REFERENCES entities(id),
  basis text NOT NULL CHECK (basis IN ('accrual','cash')),
  files jsonb NOT NULL DEFAULT '[]',
  rows_total int NOT NULL DEFAULT 0,
  total numeric(14,2) NOT NULL,
  split jsonb NOT NULL DEFAULT '{}',
  imported_by int REFERENCES users(id),
  imported_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  deleted_by int REFERENCES users(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS revenue_imports_live ON revenue_imports (month, entity_id, basis) WHERE deleted_at IS NULL;

-- Razorpay -----------------------------------------------------------------
-- History: one row per month, entered once (Mar 2025 to Mar 2026). Later months come from uploaded reports.
CREATE TABLE IF NOT EXISTS rz_history (
  month date PRIMARY KEY CHECK (extract(day FROM month) = 1),
  payments int NOT NULL DEFAULT 0, gross numeric(14,2) NOT NULL DEFAULT 0, fee numeric(14,2) NOT NULL DEFAULT 0,
  gst numeric(14,2) NOT NULL DEFAULT 0, refunds numeric(14,2) NOT NULL DEFAULT 0,
  setl_n int NOT NULL DEFAULT 0, setl_amt numeric(14,2) NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS rz_imports (
  id serial PRIMARY KEY, filename text NOT NULL, scope text NOT NULL DEFAULT '', rows_total int NOT NULL DEFAULT 0,
  payments_new int NOT NULL DEFAULT 0, payments_skipped int NOT NULL DEFAULT 0,
  settlements_new int NOT NULL DEFAULT 0, settlements_skipped int NOT NULL DEFAULT 0,
  imported_by int REFERENCES users(id), imported_at timestamptz NOT NULL DEFAULT now()
);
-- Payments and refunds, keyed by Razorpay payment id so a re-upload never counts twice. fee includes GST; gst is the GST part.
CREATE TABLE IF NOT EXISTS rz_payments (
  payment_id text PRIMARY KEY, paid_at timestamptz NOT NULL, month date NOT NULL,
  kind text NOT NULL DEFAULT 'payment' CHECK (kind IN ('payment','refund')),
  amount numeric(14,2) NOT NULL, fee numeric(14,2) NOT NULL DEFAULT 0, gst numeric(14,2) NOT NULL DEFAULT 0,
  settlement_id text, method text NOT NULL DEFAULT '', import_id int REFERENCES rz_imports(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS rz_payments_month_idx ON rz_payments (month);
-- Settlements to the bank. Matched to the bank statement by UTR and amount (computed, never stored).
CREATE TABLE IF NOT EXISTS rz_settlements (
  settlement_id text PRIMARY KEY, settled_at timestamptz NOT NULL, month date NOT NULL,
  amount numeric(14,2) NOT NULL, utr text NOT NULL DEFAULT '', import_id int REFERENCES rz_imports(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS rz_settlements_month_idx ON rz_settlements (month);

-- Razorpay history seed (Mar 2025 to Mar 2026)
INSERT INTO rz_history (month, payments, gross, fee, gst, refunds, setl_n, setl_amt) VALUES
('2025-03-01',14,77656.64,2749.12,419.36,0.00,0,0.00),
('2025-04-01',70,448059.36,15861.76,2419.60,0.00,19,396894.25),
('2025-05-01',85,471553.00,16618.45,2534.96,0.00,24,443656.83),
('2025-06-01',107,652924.82,23092.48,3504.18,0.00,20,594618.68),
('2025-07-01',70,444079.82,15720.85,2398.10,0.00,22,494534.40),
('2025-08-01',88,617462.91,21842.42,3318.12,0.00,22,623823.43),
('2025-09-01',103,708913.28,25095.99,3828.14,0.00,21,685474.12),
('2025-10-01',133,904378.50,31977.42,4871.98,0.00,23,804023.19),
('2025-11-01',156,1030581.02,36483.45,5565.22,0.00,23,1025627.32),
('2025-12-01',156,1029176.74,36420.69,5544.62,0.00,27,1032390.41),
('2026-01-01',138,965920.40,34173.94,5196.24,60.74,24,855649.31),
('2026-02-01',185,1278351.46,45247.78,6893.64,0.00,22,1164261.62),
('2026-03-01',218,1669837.48,59102.45,9004.50,4264.56,20,1401090.83)
ON CONFLICT (month) DO NOTHING;

-- Insights · Customer and Revenue Analytics
CREATE TABLE IF NOT EXISTS ins_customers (
  id serial PRIMARY KEY,
  cas_id text NOT NULL UNIQUE,
  name text NOT NULL,
  start_date date,
  inactive_date date,
  subjects int NOT NULL DEFAULT 1,
  rate numeric(12,2) NOT NULL DEFAULT 0,
  batch int NOT NULL DEFAULT 4,
  country text,
  currency text NOT NULL DEFAULT 'INR',
  invoice_override numeric(14,2),
  verticals jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'New Admission' CHECK (status IN ('Active','Inactive','New Admission','Needs update')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Price per vertical: [{vertical, subjects, rate, batch}]. When present the invoice is the sum of these lines.
ALTER TABLE ins_customers ADD COLUMN IF NOT EXISTS vlines jsonb;
CREATE INDEX IF NOT EXISTS ins_customers_status_idx ON ins_customers (status);
-- One exchange rate per currency per day (INR per 1 unit), fetched at 10:30 India time.
CREATE TABLE IF NOT EXISTS ins_fx (
  day date NOT NULL, currency text NOT NULL, rate numeric(14,6) NOT NULL,
  source text NOT NULL DEFAULT '', fetched_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day, currency)
);
-- The invoicing tracker: one row per customer per month. A closed month is frozen into these rows.
CREATE TABLE IF NOT EXISTS ins_months (
  month date PRIMARY KEY, status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  closed_at timestamptz, closed_by int REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS ins_invoices (
  month date NOT NULL REFERENCES ins_months(month) ON DELETE CASCADE,
  customer_id int NOT NULL REFERENCES ins_customers(id) ON DELETE CASCADE,
  sent boolean NOT NULL DEFAULT false, sent_date date, note text NOT NULL DEFAULT '',
  snap jsonb,
  PRIMARY KEY (month, customer_id)
);
-- Invoicing tracker v2: a new admission counts as raised when added (skipped = no invoice went out, reason in note);
-- sent_again tracks a further invoice to a new admission; actual = amount invoiced in the customer's currency when below the full price.
ALTER TABLE ins_invoices ADD COLUMN IF NOT EXISTS sent_again boolean NOT NULL DEFAULT false;
ALTER TABLE ins_invoices ADD COLUMN IF NOT EXISTS skipped boolean NOT NULL DEFAULT false;
ALTER TABLE ins_invoices ADD COLUMN IF NOT EXISTS actual numeric;

-- Joining and churn history: one row per month. April to November 2026 come from the earlier joining and churn sheet;
-- later months are saved from the start and inactive dates when the month is closed with the register.
CREATE TABLE IF NOT EXISTS ins_history (
  month date PRIMARY KEY, joined int NOT NULL DEFAULT 0, joined_inr numeric NOT NULL DEFAULT 0, churned int NOT NULL DEFAULT 0, churned_inr numeric NOT NULL DEFAULT 0,
  j_country jsonb NOT NULL DEFAULT '{}', j_vertical jsonb NOT NULL DEFAULT '{}', c_country jsonb NOT NULL DEFAULT '{}', c_vertical jsonb NOT NULL DEFAULT '{}',
  active int, source text NOT NULL DEFAULT '', saved_at timestamptz NOT NULL DEFAULT now()
);

-- People module: the employee master (one row per person, keyed by staff ID). Work type, role and business unit are
-- compulsory for anyone who is Active. Everything else sits in `data`; PAN, Aadhaar, bank, UAN, ESI and date of birth are shown to admins only.
CREATE TABLE IF NOT EXISTS fin_employee (
  sid text PRIMARY KEY, name text NOT NULL,
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','Inactive')),
  work_type text NOT NULL DEFAULT '', role text NOT NULL DEFAULT '', bu text NOT NULL DEFAULT '',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(), updated_by int REFERENCES users(id),
  CONSTRAINT fin_employee_core_chk CHECK (status = 'Inactive' OR (work_type <> '' AND role <> '' AND bu <> ''))
);
CREATE INDEX IF NOT EXISTS fin_employee_status_idx ON fin_employee (status);

-- Payroll calculation: one row per person, per vertical (group), per working month. `data` holds the typed inputs and, once derived, `data.calc`.
-- A month is Open while it is being worked on and Closed (frozen history) afterwards. A person can sit in two groups (e.g. Connectadot + Artico).
-- Summary-only history months (April to June 2026) are stored with sid 'GRP:<group>' and data.summary = true.
CREATE TABLE IF NOT EXISTS pay_month (
  month text PRIMARY KEY CHECK (month ~ '^\d{4}-\d{2}$'),
  state text NOT NULL DEFAULT 'Open' CHECK (state IN ('Open','Closed')),
  closed_at timestamptz, closed_by int REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS pay_calc (
  month text NOT NULL REFERENCES pay_month(month) ON DELETE CASCADE, sid text NOT NULL, grp text NOT NULL,
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Approved','Hold','Declined')),
  paid text NOT NULL DEFAULT '',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(), updated_by int REFERENCES users(id),
  PRIMARY KEY (month, sid, grp)
);
CREATE INDEX IF NOT EXISTS pay_calc_sid_idx ON pay_calc (sid);
-- Batch rate (per vertical), demo rate and half-pay rate (common). The rate in force for a month is the latest one effective on or before it.
CREATE TABLE IF NOT EXISTS pay_rate (
  kind text NOT NULL CHECK (kind IN ('batch','demo','half')), bu text NOT NULL DEFAULT '', rate numeric NOT NULL, eff date NOT NULL,
  PRIMARY KEY (kind, bu, eff)
);
-- Work location (what the money was spent on, e.g. TRO, EQAO) -> project.
CREATE TABLE IF NOT EXISTS pay_loc (loc text PRIMARY KEY, project text NOT NULL DEFAULT '');
ALTER TABLE pay_month ENABLE ROW LEVEL SECURITY; ALTER TABLE pay_calc ENABLE ROW LEVEL SECURITY;
ALTER TABLE pay_rate ENABLE ROW LEVEL SECURITY; ALTER TABLE pay_loc ENABLE ROW LEVEL SECURITY;

-- Google sign-in whitelist: only these emails can sign in with Google. perms = per-workspace level (none/view/edit).
CREATE TABLE IF NOT EXISTS access_list (
  email         text PRIMARY KEY,
  name          text NOT NULL DEFAULT '',
  is_admin      boolean NOT NULL DEFAULT false,
  perms         jsonb NOT NULL DEFAULT '{}'::jsonb,
  active        boolean NOT NULL DEFAULT true,
  added_by      integer,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz
);
-- Only the main admin is on the list to start. Everyone else gets in only when an admin adds their Google email in Settings.
INSERT INTO access_list (email, name, is_admin, perms) VALUES ('chapteroneacademy@gmail.com', 'Chapterone Academy', true, '{}'::jsonb) ON CONFLICT (email) DO NOTHING;
