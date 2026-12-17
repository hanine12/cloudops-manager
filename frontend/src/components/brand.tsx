'use client';

import { useId } from 'react';

// Original logo mark: an orange gradient tile with a cloud.
export function Brand({ size = 28 }: { size?: number }) {
  const id = useId();
  const gradientId = `brand-${id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role="img"
      aria-label="CloudOps Manager"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fade2a" />
          <stop offset="0.5" stopColor="#ff9830" />
          <stop offset="1" stopColor="#f2495c" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="7" fill={`url(#${gradientId})`} />
      <g fill="#111217">
        <circle cx="12" cy="19" r="4" />
        <circle cx="17.5" cy="15" r="5" />
        <circle cx="22" cy="19" r="3.5" />
        <rect x="12" y="18" width="10" height="5" />
      </g>
    </svg>
  );
}