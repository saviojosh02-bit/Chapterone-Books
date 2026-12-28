import { sql } from '@/lib/db';

export type Pay = { m: string; fy: string; ctc: number; gross: number; tds: number; ret: number; erpf: number; epf: number; pt: number; lwf: number; other: number; bonus: number; relret: number; net: number; released: number };

/** One employee's payslips, oldest first, with the same figures the Overview uses (Drafts left out).
 *  "Released" is the net payable that bank payments and salary advances have already covered. */
export async function loadEmpPay(sid: string): Promise<Pay[]> {
  return sql<Pay[]>`
    WITH ap AS (SELECT x.pid, sum(COALESCE((k.data->'pamt'->>x.pid)::numeric, 0)) a, bool_or(k.data->'pamt'->>x.pid IS NULL) nopamt
      FROM fin_bank_map k, jsonb_array_elements_text(k.data->'pay') x(pid) WHERE k.data->>'cls' = 'pay' GROUP BY x.pid),
    av AS (SELECT e->>'m' m, sum((e->>'amt')::numeric) a FROM fin_bank_map k, jsonb_array_elements(COALESCE(k.data->'advm', '[]'::jsonb)) e
      WHERE k.data->>'cls' = 'adv' AND k.data->>'sid' = ${sid} GROUP BY 1)
    SELECT p.m, p.fy,
      (CASE WHEN COALESCE((p.data->>'ctc')::numeric, 0) > 0 THEN (p.data->>'ctc')::numeric ELSE COALESCE((p.data->>'gross')::numeric, 0) + COALESCE((p.data->>'erpf')::numeric, 0) END)::float AS ctc,
      COALESCE((p.data->>'gross')::numeric, 0)::float AS gross, COALESCE((p.data->>'tds')::numeric, 0)::float AS tds, COALESCE((p.data->>'ret')::numeric, 0)::float AS ret,
      COALESCE((p.data->>'erpf')::numeric, 0)::float AS erpf, COALESCE((p.data->>'epf')::numeric, 0)::float AS epf, COALESCE((p.data->>'pt')::numeric, 0)::float AS pt, COALESCE((p.data->>'lwf')::numeric, 0)::float AS lwf,
      (COALESCE((p.data->>'oded')::numeric, 0) + COALESCE((p.data->>'oc')::numeric, 0))::float AS other, COALESCE((p.data->>'allow')::numeric, 0)::float AS bonus, COALESCE((p.data->>'rel')::numeric, 0)::float AS relret,
      COALESCE((p.data->>'net')::numeric, 0)::float AS net,
      LEAST(COALESCE((p.data->>'net')::numeric, 0), CASE WHEN ap.nopamt THEN COALESCE((p.data->>'net')::numeric, 0) ELSE COALESCE(ap.a, 0) + COALESCE(av.a, 0) END)::float AS released
    FROM fin_payslip p LEFT JOIN ap ON ap.pid = p.id LEFT JOIN av ON av.m = p.m
    WHERE p.sid = ${sid} AND COALESCE(p.data->>'appr', '') <> 'Draft' ORDER BY p.m`;
}
