import { requireUser } from '@/lib/auth';
import InsightsShell from '@/components/InsightsShell';
import { getRates } from "@/lib/insights";
import AddTabs from '@/components/ins/AddTabs';
import BulkAdd from '@/components/ins/BulkAdd';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Bulk add · Insights · Chapterone Academy' };

export default async function Bulk() {
  const u = await requireUser(); const rates = await getRates();
  return (
    <InsightsShell title="Bulk add customers" actions={<AddTabs on="bulk" />} sub="Two steps. New students are saved as New Admission.">
      {u.role === 'admin' ? <BulkAdd rates={rates.map} /> : <div className="card section muted">Only admins can add customers.</div>}
    </InsightsShell>
  );
}
