import type { ReactNode } from 'react';
import { Brand } from '@/components/brand';

// Shared frame for the login and register pages.
export function AuthCard({
  title,
  description,
  footer,
  children,
}: {
  title: string;
  description?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main
      className="flex min-h-screen items-center justify-center p-4"
      style={{
        backgroundImage:
          'radial-gradient(60rem 30rem at 50% -10%, color-mix(in srgb, var(--g-orange) 14%, transparent), transparent 70%), radial-gradient(40rem 24rem at 100% 100%, color-mix(in srgb, var(--g-blue) 10%, transparent), transparent 70%)',
      }}
    >
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <Brand size={44} />
          <div>
            <h1 className="text-xl">CloudOps Manager</h1>
            <p className="text-sm text-muted-foreground">
              Projects, servers and alerts in one place
            </p>
          </div>
        </div>

        <div className="rounded-md border bg-card p-6 shadow-lg shadow-black/30">
          <h2 className="text-base font-medium">{title}</h2>
          {description && (
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          )}
          <div className="mt-5">{children}</div>
        </div>

        {footer && (
          <p className="mt-4 text-center text-sm text-muted-foreground">{footer}</p>
        )}
      </div>
    </main>
  );
}