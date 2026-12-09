-- OPTIONAL, for trying the Revenue dashboard locally. Fictional numbers only. Never run this on your live database.
INSERT INTO revenue_entries (month, entity_id, bu_id, invoices_raised, cash_received, billing_target, collection_target)
SELECT m::date, e.id, b.id,
  100000 + (extract(month from m)::int*7919 + e.id*13331 + b.id*4001) % 90000,
  80000 + (extract(month from m)::int*3331 + e.id*7001 + b.id*2003) % 80000,
  CASE WHEN b.id <= 3 THEN 150000 END, CASE WHEN b.id <= 3 THEN 120000 END
FROM generate_series(date_trunc('year', now())::date - interval '9 months', date_trunc('month', now())::date - interval '1 month', interval '1 month') m,
     entities e, business_units b WHERE b.active
ON CONFLICT (month, entity_id, bu_id) DO NOTHING;
