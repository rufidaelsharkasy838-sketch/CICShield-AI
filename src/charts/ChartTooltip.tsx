interface TooltipEntry {
  name?: string;
  value?: number | string;
  color?: string;
  unit?: string;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string;
  valueFormatter?: (value: number | string, name?: string) => string;
}

export function ChartTooltip({ active, payload, label, valueFormatter }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  return (
    <div className="rounded-lg bg-[#111019] border border-[#2F2538] px-3 py-2.5 shadow-xl">
      {label !== undefined && (
        <p className="mb-1.5 text-xs font-medium text-[#F3F1F5] border-b border-white/[0.06] pb-1">
          {label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const displayVal =
            entry.value !== undefined && valueFormatter
              ? valueFormatter(entry.value, entry.name)
              : entry.value;
          return (
            <div key={idx} className="flex items-center justify-between gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-[#89838F]">
                <span
                  className="h-2 w-2 rounded-xs shrink-0"
                  style={{ backgroundColor: entry.color ?? '#C8203B' }}
                />
                <span>{entry.name}</span>
              </span>
              <span className="font-mono font-medium text-[#F3F1F5] tabular-nums">
                {displayVal}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
