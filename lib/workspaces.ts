/** The four workspaces (modules) and which pages belong to each. */
export type WsKey = 'finance' | 'insights' | 'people' | 'projects';
export type NavItem = { href: string; label: string; match: string[]; keepMonth?: boolean };
export type Workspace = { key: WsKey; name: string; short: string; blurb: string; home: string; icon: string[]; nav: NavItem[] };

export const WORKSPACES: Workspace[] = [
  {
    key: 'finance', name: 'Finance', short: 'Revenue, collections and expenses', home: '/overview',
    blurb: 'Follow what comes in and what goes out: revenue, billing, collections, expenses and campaign returns.',
    icon: ['M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1', 'M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4'],
    nav: [
      { href: '/overview', label: 'Overview', match: ['/overview'], keepMonth: true },
      { href: '/revenue', label: 'Revenue', match: ['/revenue'] },
      { href: '/expenses', label: 'Expenses', match: ['/expenses'] },
      { href: '/bank', label: 'Banking', match: ['/bank', '/cards'] },
      { href: '/wallet', label: 'Wallet', match: ['/wallet'] },
      { href: '/reports', label: 'Reports', match: ['/reports'], keepMonth: true },
    ],
  },
  {
    key: 'insights', name: 'Insights', short: 'Forecasts and KPIs', home: '/insights',
    blurb: 'See where the business is heading, with forecasts, budgets and live KPI dashboards.',
    icon: ['M3 3v16a2 2 0 0 0 2 2h16', 'm19 9-5 5-4-4-3 3'],
    nav: [{ href: '/insights', label: 'KPI dashboards', match: ['/insights'] }],
  },
  {
    key: 'people', name: 'People', short: 'Payroll and payslips', home: '/payroll',
    blurb: "Run payroll, send payslips and keep every employee's record in one place.",
    icon: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75', 'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0'],
    nav: [{ href: '/payroll', label: 'Payroll', match: ['/payroll'] }],
  },
  {
    key: 'projects', name: 'Projects', short: 'Costs and revenue by project', home: '/projects',
    blurb: "Follow each project's cost and income, drawn from payroll, expenses and revenue.",
    icon: ['M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z', 'M8 10v4', 'M12 10v2', 'M16 10v6'],
    nav: [{ href: '/projects', label: 'Projects', match: ['/projects'] }],
  },
];

/** Which workspace a path belongs to (settings and anything else sit under Finance). */
export function wsForPath(path: string): Workspace {
  for (const w of WORKSPACES) if (w.nav.some((n) => n.match.some((p) => path === p || path.startsWith(p + '/')))) return w;
  return WORKSPACES[0];
}

/** First name from the sign-in email: the part before the first dot, e.g. savio.josh@… → Savio. */
export function firstNameFromEmail(email: string): string {
  const local = (email || '').split('@')[0].split(/[._-]/)[0] || 'there';
  return local.charAt(0).toUpperCase() + local.slice(1).toLowerCase();
}
