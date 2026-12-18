import type { ReactNode } from 'react';
import { Label } from '@/components/ui/label';

const base =
  'w-full rounded-md border border-input text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:opacity-50';

// Class names for the native <select> and <textarea> (inputs use shadcn's Input).
export const selectClass = `h-9 bg-background px-3 ${base}`;
export const textareaClass = `min-h-20 bg-transparent px-3 py-2 ${base}`;

// A label, a control and an optional hint, stacked.
export function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}