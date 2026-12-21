import type { ReactNode } from 'react';
import { levelColor } from '@/lib/colors';

// A horizontal gauge: a label, a percentage and a coloured bar.
export function UsageBar({
  label,
  value,
  color,
}: {
  label: ReactNode;
  value: number | null; // null = no data
  color?: string; // defaults to the CPU/RAM level colour
}) {
  const barColor = color ?? levelColor(value);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-3 text-sm">
        <span className="min-w-0">{label}</span>
        <span className="shrink-0 tabular-nums" style={{ color: barColor }}>
          {value === null ? 'No data' : `${value}%`}
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label={typeof label === 'string' ? label : 'Usage'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value ?? undefined}
      >
        <div
          className="h-full rounded-full"
          style={{ width: `${value ?? 0}%`, backgroundColor: barColor }}
        />
      </div>
    </div>
  );
}