import { describe, expect, it } from 'vitest';
import { averageOf, sumOf, tally } from './dashboard.utils.js';

describe('tally', () => {
  it('counts every key, with 0 for the missing ones', () => {
    expect(
      tally([{ key: 'ONLINE', n: 3 }], ['ONLINE', 'OFFLINE'] as const),
    ).toEqual({ ONLINE: 3, OFFLINE: 0 });
  });

  it('adds rows that share a key', () => {
    expect(
      tally(
        [
          { key: 'A', n: 2 },
          { key: 'A', n: 5 },
        ],
        ['A', 'B'] as const,
      ),
    ).toEqual({ A: 7, B: 0 });
  });

  it('ignores rows whose key is not listed', () => {
    expect(
      tally([{ key: 'OTHER' as 'A', n: 9 }], ['A'] as const),
    ).toEqual({ A: 0 });
  });

  it('returns only zeros for no rows', () => {
    expect(tally([], ['A', 'B'] as const)).toEqual({ A: 0, B: 0 });
  });
});

describe('sumOf', () => {
  it('adds the values', () => {
    expect(sumOf([1, 2, 3])).toBe(6);
  });

  it('is 0 for an empty list', () => {
    expect(sumOf([])).toBe(0);
  });
});

describe('averageOf', () => {
  it('averages to one decimal', () => {
    expect(averageOf([100, 98.3, 97.5])).toBe(98.6);
  });

  it('is null for an empty list, not 0', () => {
    expect(averageOf([])).toBeNull();
  });
});