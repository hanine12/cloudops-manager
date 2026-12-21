// Grafana-style classic colours (the variables live in theme.css).
export const SEVERITY_COLORS: Record<string, string> = {
  LOW: 'var(--g-blue)',
  MEDIUM: 'var(--g-yellow)',
  HIGH: 'var(--g-orange)',
  CRITICAL: 'var(--g-red)',
};

// CPU and RAM usage: green when calm, orange when busy, red when critical.
export function levelColor(value: number | null): string {
  if (value === null) return 'var(--g-gray)';
  if (value < 60) return 'var(--g-green)';
  if (value < 80) return 'var(--g-orange)';
  return 'var(--g-red)';
}

// Availability: the higher the better.
export function availabilityColor(value: number | null): string {
  if (value === null) return 'var(--g-gray)';
  if (value >= 99) return 'var(--g-green)';
  if (value >= 95) return 'var(--g-orange)';
  return 'var(--g-red)';
}