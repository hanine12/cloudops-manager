// Pure helpers (no database): easy to unit test.

// Samples older than this are deleted, which keeps the database small.
export const RETENTION_HOURS = 24;

export interface MetricRow {
  timestamp: Date;
  cpuUsage: number;
  ramUsage: number;
}

export interface ChartPoint {
  timestamp: string; // ISO date, start of the bucket
  cpu: number;
  ram: number;
}

export const round1 = (value: number) => Math.round(value * 10) / 10;

// Wider windows use wider buckets, so a chart never receives
// much more than maxPoints points (minimum bucket: 10 seconds).
export function bucketSecondsFor(minutes: number, maxPoints = 120): number {
  return Math.max(10, Math.ceil((minutes * 60) / maxPoints));
}

// Averages raw samples into fixed-size time buckets, oldest first.
export function downsample(
  rows: MetricRow[],
  bucketSeconds: number,
): ChartPoint[] {
  const bucketMs = bucketSeconds * 1000;
  const buckets = new Map<number, { cpu: number; ram: number; count: number }>();

  for (const row of rows) {
    const key = Math.floor(row.timestamp.getTime() / bucketMs);
    const bucket = buckets.get(key) ?? { cpu: 0, ram: 0, count: 0 };
    bucket.cpu += row.cpuUsage;
    bucket.ram += row.ramUsage;
    bucket.count += 1;
    buckets.set(key, bucket);
  }

  return [...buckets.entries()]
    .sort(([a], [b]) => a - b)
    .map(([key, bucket]) => ({
      timestamp: new Date(key * bucketMs).toISOString(),
      cpu: round1(bucket.cpu / bucket.count),
      ram: round1(bucket.ram / bucket.count),
    }));
}

// Share of minutes (0 to 100, one decimal) in which the server reported
// at least one sample. It can never be above 100.
export function availabilityPercent(
  upMinutes: number,
  totalMinutes: number,
): number {
  if (totalMinutes <= 0) return 0;
  return Math.min(100, round1((upMinutes / totalMinutes) * 100));
}

// Whole minutes between two dates, never less than 1.
export function minutesBetween(from: Date, to: Date): number {
  return Math.max(1, Math.ceil((to.getTime() - from.getTime()) / 60_000));
} 