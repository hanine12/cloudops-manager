import { round1 } from '../monitoring/monitoring.utils.js';

// Turns grouped database rows into { KEY: count }, with 0 for missing keys.
// Rows whose key is not in the list are ignored.
export function tally<K extends string>(
  rows: { key: K; n: number }[],
  keys: readonly K[],
): Record<K, number> {
  const result = Object.fromEntries(keys.map((key) => [key, 0])) as Record<
    K,
    number
  >;
  for (const row of rows) {
    if (row.key in result) result[row.key] += row.n;
  }
  return result;
}

export const sumOf = (values: number[]) =>
  values.reduce((total, value) => total + value, 0);

// Average to one decimal, or null when there is nothing to average
// ("no data" must not look like 0).
export function averageOf(values: number[]): number | null {
  if (values.length === 0) return null;
  return round1(sumOf(values) / values.length);
}