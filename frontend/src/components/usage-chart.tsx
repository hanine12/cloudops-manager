'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatTime } from '@/lib/format';
import type { UsagePoint } from '@/lib/types';

const CPU_COLOR = 'var(--g-blue)';
const RAM_COLOR = 'var(--g-orange)';
const AXIS_TICK = { fill: 'var(--muted-foreground)', fontSize: 11 };

// Recharts injects active, payload and label into this element.
function UsageTooltip({
  active,
  payload,
  label,
  withSeconds,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{
    name?: string | number;
    value?: number | string | null;
    color?: string;
  }>;
  label?: string | number;
  withSeconds?: boolean;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="mb-1 font-medium">{formatTime(String(label), withSeconds)}</p>
      {payload.map((item) => (
        <p key={String(item.name)} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-2 rounded-full"
            style={{ backgroundColor: item.color }}
          />
          {item.name}:{' '}
          <span className="font-medium tabular-nums">{item.value}%</span>
        </p>
      ))}
    </div>
  );
}

export function UsageChart({
  points,
  minutes,
  height = 256,
}: {
  points: UsagePoint[];
  minutes: number; // size of the window: decides how precise the time axis is
  height?: number;
}) {
  const withSeconds = minutes <= 30;

  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2 rounded-full"
            style={{ backgroundColor: CPU_COLOR }}
          />
          CPU
        </span>
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2 rounded-full"
            style={{ backgroundColor: RAM_COLOR }}
          />
          RAM
        </span>
      </div>

      <div className="w-full" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--border)"
              vertical={false}
            />
            <XAxis
              dataKey="timestamp"
              tickFormatter={(value) => formatTime(String(value), withSeconds)}
              minTickGap={48}
              tick={AXIS_TICK}
              stroke="var(--border)"
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickFormatter={(value) => `${value}%`}
              width={44}
              tick={AXIS_TICK}
              stroke="var(--border)"
            />
            <Tooltip
              content={<UsageTooltip withSeconds={withSeconds} />}
              cursor={{ stroke: 'var(--border)' }}
            />
            {/* No animation: the chart refreshes every few seconds. */}
            <Line
              type="monotone"
              dataKey="cpu"
              name="CPU"
              stroke={CPU_COLOR}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="ram"
              name="RAM"
              stroke={RAM_COLOR}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}