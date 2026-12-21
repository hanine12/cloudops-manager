import { SEVERITY_COLORS } from '@/lib/colors';
import { tint } from '@/lib/tint';

export function SeverityBadge({ severity }: { severity: string }) {
  const color = SEVERITY_COLORS[severity] ?? 'var(--g-gray)';
  return (
    <span
      className="inline-flex rounded-sm px-2 py-0.5 text-xs font-semibold tracking-wide"
      style={{ color, backgroundColor: tint(color, 16) }}
    >
      {severity}
    </span>
  );
}