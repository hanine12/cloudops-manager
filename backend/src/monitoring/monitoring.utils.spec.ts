import { describe, expect, it } from 'vitest';
import {
  availabilityPercent,
  bucketSecondsFor,
  downsample,
  minutesBetween,
} from './monitoring.utils.js';

// Seconds after 2026-01-01 10:00:00 UTC (a whole hour: aligned with 10 s buckets).
const at = (seconds: number) => new Date(Date.UTC(2026, 0, 1, 10, 0, seconds));
const row = (seconds: number, cpu: number, ram: number) => ({
  timestamp: at(seconds),
  cpuUsage: cpu,
  ramUsage: ram,
});

describe('bucketSecondsFor', () => {
  it('uses wider buckets for wider windows', () => {
    expect(bucketSecondsFor(60)).toBe(30);
    expect(bucketSecondsFor(1440)).toBe(720);
  });

  it('never goes below 10 seconds', () => {
    expect(bucketSecondsFor(5)).toBe(10);
  });

  it('respects a custom number of points', () => {
    expect(bucketSecondsFor(60, 60)).toBe(60);
  });
});

describe('downsample', () => {
  it('returns nothing for no data', () => {
    expect(downsample([], 10)).toEqual([]);
  });

  it('averages the samples of each bucket', () => {
    const points = downsample(
      [row(0, 10, 20), row(5, 30, 40), row(12, 50, 60)],
      10,
    );

    expect(points).toEqual([
      { timestamp: at(0).toISOString(), cpu: 20, ram: 30 },
      { timestamp: at(10).toISOString(), cpu: 50, ram: 60 },
    ]);
  });

  it('returns the oldest bucket first, whatever the input order', () => {
    const points = downsample([row(12, 50, 60), row(0, 10, 20)], 10);

    expect(points.map((p) => p.timestamp)).toEqual([
      at(0).toISOString(),
      at(10).toISOString(),
    ]);
  });

  it('rounds averages to one decimal', () => {
    const points = downsample([row(0, 10, 0), row(1, 10, 0), row(2, 11, 0)], 10);

    expect(points[0].cpu).toBe(10.3);
  });
});

describe('availabilityPercent', () => {
  it('is the share of minutes with data, to one decimal', () => {
    expect(availabilityPercent(59, 60)).toBe(98.3);
    expect(availabilityPercent(60, 60)).toBe(100);
    expect(availabilityPercent(0, 60)).toBe(0);
  });

  it('is never above 100', () => {
    expect(availabilityPercent(120, 60)).toBe(100);
  });

  it('is 0 when there is no time to measure', () => {
    expect(availabilityPercent(5, 0)).toBe(0);
  });
});

describe('minutesBetween', () => {
  it('rounds up to whole minutes', () => {
    expect(minutesBetween(at(0), at(90))).toBe(2);
  });

  it('counts an exact minute as one', () => {
    expect(minutesBetween(at(0), at(60))).toBe(1);
  });

  it('is never less than 1', () => {
    expect(minutesBetween(at(0), at(0))).toBe(1);
  });
});