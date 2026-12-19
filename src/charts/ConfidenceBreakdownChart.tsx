import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Gauge } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import type { ClassProbability } from '../types';
import { ChartTooltip } from './ChartTooltip';

export function ConfidenceBreakdownChart({
  probabilities,
}: {
  probabilities: ClassProbability[] | null | undefined;
}) {
  if (!probabilities || probabilities.length === 0) {
    return (
      <EmptyState
        compact
        icon={<Gauge className="h-5 w-5" />}
        title="No confidence distribution"
        description="Per-class softmax probabilities will visualize here after a live model prediction completes."
      />
    );
  }

  const chartData = probabilities.slice(0, 6).map((p) => ({
    label: p.label,
    percent: Number((p.probability * 100).toFixed(2)),
    isAttack: p.isAttack,
  }));

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 100]}
            unit="%"
            tick={{ fill: '#89838F', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={118}
            tick={{ fill: '#F3F1F5', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={<ChartTooltip valueFormatter={(v) => `${v}%`} />}
            cursor={{ fill: 'rgba(255,255,255,0.03)' }}
          />
          <Bar dataKey="percent" name="Confidence" radius={[0, 4, 4, 0]} maxBarSize={20}>
            {chartData.map((entry, idx) => (
              <Cell key={entry.label ?? idx} fill={entry.isAttack ? '#FF3155' : '#27D69B'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
