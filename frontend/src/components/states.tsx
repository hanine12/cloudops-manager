import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { tint } from '@/lib/tint';

const redBox = {
  color: 'var(--g-red)',
  borderColor: tint('var(--g-red)', 40),
  backgroundColor: tint('var(--g-red)', 10),
};

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      className="divide-y overflow-hidden rounded-md border"
      aria-busy="true"
      aria-label="Loading"
    >
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-12 animate-pulse bg-muted/40" />
      ))}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-md border p-4 text-sm"
      style={redBox}
    >
      <p>{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

// Inline error line for forms (login, register).
export function FormError({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-md border px-3 py-2 text-sm" style={redBox}>
      {message}
    </p>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}