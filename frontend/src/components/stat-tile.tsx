import { tint } from '@/lib/tint';

// Grafana-style "stat panel": a big coloured number with a coloured base line.
export function StatTile({
  title,
  value,
  hint,
  color,
}: {
  title: string;
  value: string;
  hint?: string;
  color: string;
}) {
  return (
    <section
      className="relative overflow-hidden rounded-md border bg-card p-4"
      style={{
        backgroundImage: `linear-gradient(180deg, transparent 40%, ${tint(color, 7)})`,
      }}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <p className="mt-2 text-3xl font-semibold tabular-nums" style={{ color }}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-0.5"
        style={{ backgroundColor: color }}
      />
    </section>
  );
}