import { requireUser } from '@/lib/auth';
import InsightsShell, { Tiles, Empty, Soon } from '@/components/InsightsShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Invoicing tracker · Insights · Chapterone Academy' };

export default async function InvoicingPage() {
  await requireUser();
  void Tiles; void Empty; void Soon;
  return (
    <InsightsShell active="/insights/revenue/invoicing" title="Invoicing tracker" sub="The open month: who has been invoiced, who is pending and why.">
      <div className="card section"><div className="ins-bar"><div><div className="muted small">Billing month</div><b style={{ fontSize: 20 }}>December 2026</b> <span className="ins-badge">Open</span></div><button type="button" className="btn" disabled style={{ marginLeft: 'auto' }}>Close month and start the next</button></div></div>
      <Tiles items={[['Active customers', '—'], ['Invoices raised', '—'], ['Invoices pending', '—'], ['Total MRR', '—'], ['Raised MRR', '—'], ['Pending MRR', '—']]} />
      <div className="card section"><h2>Pending by vertical</h2><Empty cols={['Vertical', 'Customers', 'Sent', 'Pending', 'Pending MRR (INR)']} note="Connectadot, Clefverse, Artico and Pitone." /></div>
      <div className="card section"><h2>Invoice tracker</h2><Empty cols={['Customer', 'Country', 'Verticals', 'Amount (INR)', 'Invoice sent', 'Sent date', 'Note if not sent']} note="Every active and new-admission customer appears here. Tick Sent when the invoice goes out, or write why it did not." /></div>
      <Soon>The month stays open until you click Close. Nothing resets by itself on 1 January.</Soon>
    </InsightsShell>
  );
}
