import { describe, expect, it } from 'vitest';
import { nextSample } from './simulation.js';

// A "random" source that always answers 0.5: no noise and no spike.
const flat = () => 0.5;

// A random source that replays a list, then answers 0.99 (no spike) forever.
const fromList = (values: number[]) => {
  let index = 0;
  return () => values[index++] ?? 0.99;
};

// Server 1 has a baseline of 37% CPU and 51% RAM.
describe('nextSample', () => {
  it('starts at the baseline of the server', () => {
    expect(nextSample(1, undefined, flat)).toEqual({ cpu: 37, ram: 51 });
  });

  it('gives different servers different baselines', () => {
    expect(nextSample(1, undefined, flat)).not.toEqual(
      nextSample(2, undefined, flat),
    );
  });

  it('moves back toward the baseline after a high value', () => {
    expect(nextSample(1, { cpu: 77, ram: 91 }, flat)).toEqual({
      cpu: 71,
      ram: 85,
    });
  });

  it('adds a CPU spike when the dice say so', () => {
    // noise, noise, spike chance (yes), spike size (minimum)
    expect(nextSample(1, undefined, fromList([0.5, 0.5, 0.0, 0.0]))).toEqual({
      cpu: 72,
      ram: 51,
    });
  });

  it('adds a rare RAM spike when the dice say so', () => {
    // noise, noise, no CPU spike, RAM spike chance (yes)
    expect(nextSample(1, undefined, fromList([0.5, 0.5, 0.99, 0.0]))).toEqual({
      cpu: 37,
      ram: 81,
    });
  });

  it('never goes above 100', () => {
    const sample = nextSample(1, { cpu: 99, ram: 99 }, fromList([0.5, 0.5, 0.0, 0.0]));

    expect(sample.cpu).toBe(100);
  });

  it('never goes below 1', () => {
    const sample = nextSample(1, { cpu: 1, ram: 1 }, fromList([0.0, 0.0, 0.99]));

    expect(sample.cpu).toBe(1);
    expect(sample.ram).toBe(6.5);
  });

  it('always stays in range with one decimal over a long run', () => {
    let sample = nextSample(3);
    for (let i = 0; i < 500; i++) {
      sample = nextSample(3, sample);
      expect(sample.cpu).toBeGreaterThanOrEqual(1);
      expect(sample.cpu).toBeLessThanOrEqual(100);
      expect(sample.ram).toBeGreaterThanOrEqual(1);
      expect(sample.ram).toBeLessThanOrEqual(100);
      expect(Math.round(sample.cpu * 10) / 10).toBe(sample.cpu);
    }
  });
});