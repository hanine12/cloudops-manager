import { tint } from '@/lib/tint';

const COLORS: Record<string, string> = {
  ACTIVE: 'var(--g-green)',
  ONLINE: 'var(--g-green)',
  RUNNING: 'var(--g-green)',
  RESOLVED: 'var(--g-green)',
  OFFLINE: 'var(--g-red)',
  FAILED: 'var(--g-red)',
  MAINTENANCE: 'var(--g-orange)',
  OPEN: 'var(--g-orange)',
  ARCHIVED: 'var(--g-gray)',
  STOPPED: 'var(--g-gray)',
};

export function StatusBadge({ status }: { status: string }) {
  const color = COLORS[status] ?? 'var(--g-gray)';
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-xs font-medium"
      style={{ color, backgroundColor: tint(color, 14) }}
    >
      <span
        aria-hidden="true"
        className="size-1.5 rounded-full"
        style={{ backgroundColor: color }}
      />
      {status}
    </span>
  );
}