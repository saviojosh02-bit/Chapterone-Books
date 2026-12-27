/** People module: the employee master's fields, lists and small helpers. */
export const WORK_TYPES = ['Employee', 'Contractor', 'Partner'] as const;
export const BUSINESS_UNITS = ['Connectadot', 'Artico', 'Clefverse', 'Pitone', 'Chapterone', 'Connectadot + Artico'] as const;
export const STATUSES = ['Active', 'Inactive'] as const;

export type Field = { key: string; label: string; group: 'personal' | 'contact' | 'work' | 'id' | 'bank'; sensitive?: boolean; type?: 'date' | 'text' | 'area' };

/** Stored in fin_employee.data. `sensitive` fields are only ever sent to admins. */
export const FIELDS: Field[] = [
  { key: 'gender', label: 'Gender', group: 'personal' },
  { key: 'dob', label: 'Date of birth', group: 'personal', sensitive: true, type: 'date' },
  { key: 'father', label: "Father's full name", group: 'personal' },
  { key: 'qualification', label: 'Highest qualification', group: 'personal' },
  { key: 'subject', label: 'Subject', group: 'personal' },
  { key: 'mobile', label: 'Mobile number', group: 'contact' },
  { key: 'email', label: 'Mail ID', group: 'contact' },
  { key: 'address', label: 'Address', group: 'contact', type: 'area' },
  { key: 'locality', label: 'Locality', group: 'contact' },
  { key: 'district', label: 'District', group: 'contact' },
  { key: 'state', label: 'State', group: 'contact' },
  { key: 'pincode', label: 'Pincode', group: 'contact' },
  { key: 'coworker', label: 'Co-worker ID', group: 'work' },
  { key: 'hours', label: 'Commitment hours', group: 'work' },
  { key: 'enrolment', label: 'Enrolment date', group: 'work', type: 'date' },
  { key: 'raise', label: 'Raise date', group: 'work', type: 'date' },
  { key: 'expiry', label: 'Contract expiry', group: 'work', type: 'date' },
  { key: 'salary', label: 'Salary', group: 'work' },
  { key: 'rate', label: 'Actual rate (₹ per hour)', group: 'work' },
  { key: 'reviewer', label: 'Reviewer', group: 'work' },
  { key: 'declaration', label: 'Declaration accepted', group: 'work' },
  { key: 'pan', label: 'PAN', group: 'id', sensitive: true },
  { key: 'aadhaar', label: 'Aadhaar', group: 'id', sensitive: true },
  { key: 'uan', label: 'UAN (PF)', group: 'id', sensitive: true },
  { key: 'esi', label: 'ESI number', group: 'id', sensitive: true },
  { key: 'bank', label: 'Bank', group: 'bank', sensitive: true },
  { key: 'branch', label: 'Branch', group: 'bank', sensitive: true },
  { key: 'account', label: 'Account number', group: 'bank', sensitive: true },
  { key: 'ifsc', label: 'IFSC', group: 'bank', sensitive: true },
];
export const FIELD_KEYS = new Set(FIELDS.map((f) => f.key).concat(['note']));
export const SENSITIVE = new Set(FIELDS.filter((f) => f.sensitive).map((f) => f.key));

export type Employee = { sid: string; name: string; status: string; work_type: string; role: string; bu: string; data: Record<string, unknown> };

/** Removes every sensitive field unless the viewer is an admin. */
export function forViewer(e: Employee, admin: boolean): Employee {
  if (admin) return e;
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(e.data)) if (!SENSITIVE.has(k) && k !== 'checks' && k !== 'source') data[k] = v;
  return { ...e, data };
}

export const inr = (n: number | null | undefined) => (n == null ? '–' : '₹' + Math.round(n).toLocaleString('en-IN'));
export const monthLabel = (m: string | null | undefined) => (m ? new Date(m + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }) : '–');
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
export function fyOf(m: string) { const [y, mo] = m.split('-').map(Number); const s = mo >= 4 ? y : y - 1; return `FY${String(s).slice(2)}-${String(s + 1).slice(2)}`; }
export function dateLabel(v: unknown) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(v)) return v == null || v === '' ? '–' : String(v);
  return new Date(v.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
