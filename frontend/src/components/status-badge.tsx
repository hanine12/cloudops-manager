const STYLES: Record<string, string> = {
  ACTIVE: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  ONLINE: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  OFFLINE: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
  MAINTENANCE:
    'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  ARCHIVED: 'bg-muted text-muted-foreground',
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
        STYLES[status] ?? 'bg-muted text-muted-foreground'
      }`}
    >
      {status}
    </span>
  );
}