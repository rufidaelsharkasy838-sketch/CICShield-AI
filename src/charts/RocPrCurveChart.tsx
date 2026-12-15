import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LineChart as LineChartIcon } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { SkeletonBlock } from '../components/SkeletonBlock';
import type { CurvePoint } from '../types';
import { ChartTooltip } from './ChartTooltip';

interface RocPrCurveChartProps {
  mode: 'roc' | 'pr';
  points: CurvePoint[] | null | undefined;
  modelName?: string;
  isLoading?: boolean;
}

export function RocPrCurveChart({ mode, points, modelName, isLoading = false }: RocPrCurveChartProps) {
  if (isLoading) {
    return <SkeletonBlock className="h-64 w-full" />;
  }

  const isRoc = mode === 'roc';

  if (!points || points.length === 0) {
    return (
      <EmptyState
        compact
        icon={<LineChartIcon className="h-5 w-5" />}
        title={isRoc ? 'ROC curve not available' : 'Precision-Recall curve not available'}
        description={
          isRoc
            ? 'True Positive Rate vs. False Positive Rate curve coordinates will render once model evaluation artifacts are supplied.'
            : 'Precision vs. Recall threshold curve coordinates will render once model evaluation artifacts are supplied.'
        }
        artifactHint={isRoc ? 'model.rocCurve[]' : 'model.prCurve[]'}
      />
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 16, left: -12, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
          <XAxis
            dataKey="x"
            type="number"
            domain={[0, 1]}
            tick={{ fill: '#89838F', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
            tickLine={false}
            label={{
              value: isRoc ? 'False Positive Rate' : 'Recall',
              position: 'insideBottom',
              offset: -4,
              fill: '#89838F',
              fontSize: 11,
            }}
          />
          <YAxis
            type="number"
            domain={[0, 1]}
            tick={{ fill: '#89838F', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            label={{
              value: isRoc ? 'True Positive Rate' : 'Precision',
              angle: -90,
              position: 'insideLeft',
              fill: '#89838F',
              fontSize: 11,
            }}
          />
          <Tooltip
            content={
              <ChartTooltip
                valueFormatter={(v) => (typeof v === 'number' ? v.toFixed(4) : String(v))}
              />
            }
          />
          <Line
            type="monotone"
            dataKey="y"
            name={modelName ?? (isRoc ? 'TPR' : 'Precision')}
            stroke={isRoc ? '#FF3155' : '#27D69B'}
            strokeWidth={2.2}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
