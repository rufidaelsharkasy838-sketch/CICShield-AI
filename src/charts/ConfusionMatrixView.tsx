import { Grid3X3 } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { SkeletonBlock } from '../components/SkeletonBlock';
import type { ConfusionMatrixData } from '../types';

interface ConfusionMatrixViewProps {
  data: ConfusionMatrixData | null | undefined;
  isLoading?: boolean;
}

export function ConfusionMatrixView({ data, isLoading = false }: ConfusionMatrixViewProps) {
  if (isLoading) {
    return <SkeletonBlock className="h-64 w-full" />;
  }

  if (!data || !data.labels.length || !data.matrix.length) {
    return (
      <EmptyState
        compact
        icon={<Grid3X3 className="h-5 w-5" />}
        title="Confusion matrix unavailable"
        description="Per-class classification counts (TP, FP, TN, FN) will display here once test-set predictions are exported from training."
        artifactHint="model.confusionMatrix"
      />
    );
  }

  const maxVal = Math.max(
    1,
    ...data.matrix.flatMap((row) => row.map((cell) => Number(cell) || 0))
  );

  return (
    <div className="overflow-x-auto">
      <div className="inline-block min-w-full align-middle">
        <div className="mb-2 flex items-center justify-between text-xs text-[#89838F]">
          <span>Rows: Actual Class</span>
          <span>Columns: Predicted Class</span>
        </div>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr>
              <th className="p-2 text-left text-[#89838F] font-medium border-b border-white/[0.06]">
                Actual \ Pred
              </th>
              {data.labels.map((lbl) => (
                <th
                  key={lbl}
                  className="p-2 text-center font-medium text-[#F3F1F5] border-b border-white/[0.06] whitespace-nowrap"
                >
                  {lbl}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.matrix.map((row, rIdx) => (
              <tr key={data.labels[rIdx] ?? rIdx}>
                <th className="p-2 text-left font-medium text-[#F3F1F5] border-r border-white/[0.06] whitespace-nowrap">
                  {data.labels[rIdx]}
                </th>
                {row.map((val, cIdx) => {
                  const isDiagonal = rIdx === cIdx;
                  const intensity = Math.max(0.08, Math.min(0.65, val / maxVal));
                  const bgColor = isDiagonal
                    ? `rgba(39, 214, 155, ${intensity * 0.45})`
                    : val > 0
                    ? `rgba(255, 49, 85, ${intensity * 0.45})`
                    : 'rgba(17, 16, 25, 0.7)';

                  return (
                    <td
                      key={cIdx}
                      className="p-2.5 text-center font-mono tabular-nums text-[#F3F1F5] border border-white/[0.05]"
                      style={{ backgroundColor: bgColor }}
                    >
                      {val.toLocaleString()}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
