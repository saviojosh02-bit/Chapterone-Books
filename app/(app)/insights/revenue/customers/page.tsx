import { requireUser } from '@/lib/auth';
import InsightsShell, { Tiles, Empty, Soon } from '@/components/InsightsShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Customers · Insights · Chapterone Academy' };

export default async function CustomersPage() {
  await requireUser();
  void Tiles; void Empty; void Soon;
  return (
    <InsightsShell active="/insights/revenue/customers" title="Customers" sub="The master data. Every figure in Insights is calculated from this list.">
      <div className="card section">
        <div className="ins-bar"><input className="ins-in" placeholder="Search name or CAS ID" disabled /><select className="ins-in" disabled><option>Any status</option></select><select className="ins-in" disabled><option>Any country</option></select><select className="ins-in" disabled><option>Any vertical</option></select><button type="button" className="btn" disabled style={{ marginLeft: 'auto' }}>＋ Add customer</button></div>
        <Empty cols={['CAS ID', 'Name', 'Start date', 'Inactive date', 'Country', 'Currency', 'Subjects', 'Rate per hour', 'Batch', 'Invoice amount', 'Amount (INR)', 'Per hour (INR)', 'Verticals', 'Status']} note="No customers yet. Add them here one by one, or upload your master data sheet." />
      </div>
      <div className="ins-two">
        <div className="card section"><h2>You type</h2><ul className="ins-ul"><li>CAS ID and name</li><li>Start date (today by default) and inactive date</li><li>Total subjects and rate per hour</li><li>Batch: 4, 8, 12 or 24 classes</li><li>Country (dropdown of 6 to 7 countries)</li><li>Verticals and status</li></ul></div>
        <div className="card section"><h2>Calculated for you</h2><ul className="ins-ul"><li>Currency, from the country</li><li>Invoice amount = subjects × rate × batch</li><li>Amount in INR, at the market rate of the day</li><li>Per hour in INR</li></ul></div>
      </div>
    </InsightsShell>
  );
}
