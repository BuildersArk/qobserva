const STYLE: Record<string, [string, string]> = {
  success: ['bg-success/10 text-success', 'bg-success'],
  failed: ['bg-error/10 text-error', 'bg-error'],
};

export default function StatusBadge({ status }: { status: string }) {
  const [pill, dot] = STYLE[status] ?? ['bg-dark-text-muted/10 text-dark-text-muted', 'bg-dark-text-muted'];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {status}
    </span>
  );
}
