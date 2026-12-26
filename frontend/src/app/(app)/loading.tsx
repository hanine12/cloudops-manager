export default function Loading() {
  return (
    <div
      className="flex flex-col gap-4"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="h-8 w-48 animate-pulse rounded-md bg-muted/40" />
      <div className="h-64 animate-pulse rounded-md border bg-muted/40" />
    </div>
  );
}
