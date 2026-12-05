'use client';

import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { errorMessage, fetchMe, logout } from '@/lib/auth';

export default function DashboardPage() {
  const { data: user, isLoading, error } = useQuery({
    queryKey: ['me'],
    queryFn: fetchMe,
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-6">
      <h1 className="text-3xl font-bold">Dashboard</h1>

      {isLoading && <p className="text-muted-foreground">Loading…</p>}

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error)}
        </p>
      )}

      {user && (
        <p>
          Signed in as <strong>{user.name}</strong> ({user.email}), role{' '}
          <strong>{user.role}</strong>.
        </p>
      )}

      <div>
        <Button variant="outline" onClick={logout}>
          Log out
        </Button>
      </div>
    </main>
  );
}