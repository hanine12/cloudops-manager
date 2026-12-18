import { Suspense } from 'react';
import { ProjectDetail } from './project-detail';

// The page itself is a server component: the Suspense boundary lets Next
// prepare the shell while the client component reads the id from the URL.
export default function ProjectPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      <ProjectDetail />
    </Suspense>
  );
}