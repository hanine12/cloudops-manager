// A soft transparent version of a colour, e.g. for badge backgrounds.
export const tint = (color: string, percent: number) =>
  `color-mix(in srgb, ${color} ${percent}%, transparent)`;