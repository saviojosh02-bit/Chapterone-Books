'use client';
import { useRouter } from 'next/navigation';

/** Financial-year picker for one employee's payroll. Changing it reloads the page for the same employee. */
export default function FyFilter({ emp, fys, value }: { emp: string; fys: { v: string; label: string }[]; value: string }) {
  const router = useRouter();
  return (
    <select className="emp-fy" aria-label="Financial year" value={value}
      onChange={(e) => router.push(`/people/overview?emp=${emp}${e.target.value ? `&efy=${encodeURIComponent(e.target.value)}` : ''}`)}>
      <option value="">All financial years</option>
      {fys.map((f) => <option key={f.v} value={f.v}>{f.label}</option>)}
    </select>
  );
}
