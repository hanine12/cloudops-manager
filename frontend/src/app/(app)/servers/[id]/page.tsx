import { Suspense } from 'react';
import { ServerDetail } from './server-detail';

// The page itself is a server component: the Suspense boundary lets Next
// prepare the shell while the client component reads the id from the URL.
export default function ServerPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      <ServerDetail />
    </Suspense>
  );
}