'use client';
import { Bar, BarChart, CartesianGrid, Legend, Line, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const fmtShort = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1e7) return `₹${(v / 1e7).toFixed(1)}Cr`;
  if (a >= 1e5) return `₹${(v / 1e5).toFixed(1)}L`;
  if (a >= 1e3) return `₹${(v / 1e3).toFixed(0)}k`;
  return `₹${v}`;
};
const fmtFull = (v: unknown) => typeof v === 'number' ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v) : String(v ?? '—');

export type Series = { key: string; name: string; color: string; type?: 'bar' | 'line' };
export default function TrendChart({ data, series, height = 260 }: { data: Record<string, string | number | null>[]; series: Series[]; height?: number }) {
  const hasLine = series.some((s) => s.type === 'line');
  const Chart = hasLine ? ComposedChart : BarChart;
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <Chart data={data} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
          <CartesianGrid stroke="#e8ecf6" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5d6685' }} tickLine={false} axisLine={{ stroke: '#d8deee' }} />
          <YAxis tickFormatter={fmtShort} tick={{ fontSize: 11, fill: '#5d6685' }} tickLine={false} axisLine={false} width={56} />
          <Tooltip formatter={fmtFull} contentStyle={{ borderRadius: 8, border: '1px solid #e2e6f2', fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} iconType="square" />
          {series.map((s) => s.type === 'line'
            ? <Line key={s.key} dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls isAnimationActive={false} />
            : <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[3, 3, 0, 0]} maxBarSize={28} isAnimationActive={false} />)}
        </Chart>
      </ResponsiveContainer>
    </div>
  );
}
