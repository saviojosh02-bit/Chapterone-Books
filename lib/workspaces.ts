/** The four workspaces (modules) and which pages belong to each. */
export type WsKey = 'finance' | 'insights' | 'people' | 'projects';
export type NavItem = { href: string; label: string; match: string[]; keepMonth?: boolean; icon?: string; exact?: boolean; sub?: boolean };
export type Workspace = { key: WsKey; name: string; short: string; blurb: string; home: string; icon: string[]; nav: NavItem[] };

export const WORKSPACES: Workspace[] = [
  {
    key: 'finance', name: 'Finance', short: 'Revenue, collections and expenses', home: '/overview',
    blurb: "Know what came in, what went out, and what's left.",
    icon: ['M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1', 'M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4'],
    nav: [
      { href: '/overview', label: 'Overview', match: ['/overview'], keepMonth: true, icon: 'home' },
      { href: '/revenue', label: 'Revenue', match: ['/revenue'], icon: 'revenue' },
      { href: '/razorpay', label: 'Razorpay', match: ['/razorpay'], icon: 'card' },
      { href: '/expenses', label: 'Expenses', match: ['/expenses'], icon: 'expenses' },
      { href: '/bank', label: 'Banking', match: ['/bank', '/cards'], icon: 'bank' },
      { href: '/wallet', label: 'Wallet', match: ['/wallet'], icon: 'statement' },
      { href: '/reports', label: 'Reports', match: ['/reports'], keepMonth: true, icon: 'report' },
    ],
  },
  {
    key: 'insights', name: 'Insights', short: 'Forecasts and KPIs', home: '/insights',
    blurb: "Forecasts, budgets and live KPIs to see where the business is heading.",
    icon: ['M3 3v16a2 2 0 0 0 2 2h16', 'm19 9-5 5-4-4-3 3'],
    nav: [{ href: '/insights', label: 'Areas', match: ['/insights'], icon: 'grid' }],
  },
  {
    key: 'people', name: 'People', short: 'Employees, payroll and payslips', home: '/paycalc/overview',
    blurb: "Pay your team on time and keep every record in order.",
    icon: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75', 'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0'],
    nav: [
      { href: '/paycalc/overview', label: 'Overview', match: [], exact: true, icon: 'grid' },
      { href: '/people/overview', label: 'Employee dashboard', match: [], exact: true, icon: 'grid' },
      { href: '/people', label: 'Employees', match: ['/people'], icon: 'users', sub: true },
      { href: '/paycalc', label: 'Payroll calculation', match: ['/paycalc'], exact: true, icon: 'receipt' },
      { href: '/paycalc/dashboard', label: 'Payroll dashboard', match: [], exact: true, icon: 'grid' },
      { href: '/paycalc/history', label: 'Calculation history', match: [], exact: true, icon: 'archive' },
      { href: '/paycalc/setup', label: 'Calculation setup', match: [], exact: true, icon: 'revenue' },
      { href: '/paycalc/entry', label: 'Monthly payroll entry', match: [], exact: true, icon: 'card' },
      { href: '/paycalc/payslips', label: 'Payslips', match: [], exact: true, icon: 'receipt' },
      { href: '/paycalc/config', label: 'Payroll configuration', match: [], exact: true, icon: 'users' },
      { href: '/paycalc/policies', label: 'Pay policies', match: [], exact: true, icon: 'card' },
      { href: '/paycalc/rules', label: 'Payroll rules', match: [], exact: true, icon: 'report' },
      { href: '/payroll', label: 'Payroll register', match: ['/payroll'], icon: 'report' },
    ],
  },
  {
    key: 'projects', name: 'Projects', short: 'Costs and revenue by project', home: '/projects',
    blurb: "Cost, income and progress for every project, side by side.",
    icon: ['M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z', 'M8 10v4', 'M12 10v2', 'M16 10v6'],
    nav: [{ href: '/projects', label: 'Projects', match: ['/projects'], icon: 'report' }],
  },
];

/** Which workspace a path belongs to (settings and anything else sit under Finance). */
export function wsForPath(path: string): Workspace {
  if (path === '/insights' || path.startsWith('/insights/')) return WORKSPACES.find((w) => w.key === 'insights')!;
  if (path === '/paycalc' || path.startsWith('/paycalc/')) return WORKSPACES.find((w) => w.key === 'people')!;
  for (const w of WORKSPACES) if (w.nav.some((n) => n.match.some((p) => path === p || path.startsWith(p + '/')))) return w;
  return WORKSPACES[0];
}

/** First name from the sign-in email: the part before the first dot, e.g. savio.josh@… → Savio. */
export function firstNameFromEmail(email: string): string {
  const local = (email || '').split('@')[0].split(/[._-]/)[0] || 'there';
  return local.charAt(0).toUpperCase() + local.slice(1).toLowerCase();
}

/** The left rail's items: the sections of the workspace you are in (Insights lists its areas, then the pages of the open area). */
export function railFor(path: string): { ws: Workspace; items: NavItem[] } {
  const ws = wsForPath(path);
  if (ws.key !== 'insights') return { ws, items: ws.nav };
  if (path === '/insights/revenue' || path.startsWith('/insights/revenue/')) {
    return { ws, items: [
      { href: '/insights', label: 'All areas', match: [], exact: true, icon: 'grid' },
      { href: '/insights/revenue/customers/all?status=Active', label: 'Customers', match: ['/insights/revenue/customers'], exact: false, icon: 'users' },
      { href: '/insights/revenue', label: 'Revenue summary', match: [], exact: true, icon: 'revenue' },
      { href: '/insights/revenue/invoicing', label: 'Invoicing tracker', match: [], exact: true, icon: 'receipt' },
      { href: '/insights/revenue/churn', label: 'Joining and churn', match: [], exact: true, icon: 'trend' },
      { href: '/insights/revenue/register', label: 'Monthly register', match: [], exact: true, icon: 'archive' },
      { href: '/insights/revenue/report', label: 'Internal report', match: [], exact: true, icon: 'report' },
    ] };
  }
  return { ws, items: [] };
}
