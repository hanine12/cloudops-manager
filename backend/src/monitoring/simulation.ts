import { round1 } from './monitoring.utils.js';

export interface Sample {
  cpu: number;
  ram: number;
}

const clamp = (value: number) => Math.min(100, Math.max(1, value));

// One step of a random walk. Each server drifts around its own baseline,
// with occasional CPU spikes so that alert rules have something to catch.
// "random" can be replaced in tests to make the result predictable.
export function nextSample(
  serverId: number,
  previous?: Sample,
  random: () => number = Math.random,
): Sample {
  const baseCpu = 30 + ((serverId * 7) % 25); // 30 to 54
  const baseRam = 40 + ((serverId * 11) % 25); // 40 to 64

  const cpuNow = previous?.cpu ?? baseCpu;
  const ramNow = previous?.ram ?? baseRam;

  // Move 15% of the way back to the baseline, then add some noise.
  let cpu = cpuNow + (baseCpu - cpuNow) * 0.15 + (random() * 2 - 1) * 6;
  let ram = ramNow + (baseRam - ramNow) * 0.15 + (random() * 2 - 1) * 2;

  if (random() < 0.02) cpu += 35 + random() * 10; // CPU spike
  if (random() < 0.005) ram += 30; // rare RAM spike

  return { cpu: round1(clamp(cpu)), ram: round1(clamp(ram)) };
}