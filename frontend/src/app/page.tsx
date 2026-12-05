import { ApiStatus } from '@/components/api-status';

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-6">
      <h1 className="text-3xl font-bold">CloudOps Manager</h1>
      <p className="text-muted-foreground">
        Manage your projects, servers and applications in one place.
      </p>
      <ApiStatus />
    </main>
  );
}