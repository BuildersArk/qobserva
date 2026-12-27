interface MetricCardProps {
  label: string;
  value: string;
  change?: string;
  onClick?: () => void;
  clickable?: boolean;
  title?: string; // hover tooltip
}

export default function MetricCard({ label, value, change, onClick, clickable = false, title }: MetricCardProps) {
  const content = (
    <>
      <span className="block text-xs font-medium text-dark-text-muted mb-1.5">{label}</span>
      <span className="block text-2xl font-semibold text-heading tabular-nums tracking-tight break-words">{value}</span>
      {change && <span className="block text-xs text-dark-text-muted mt-1.5">{change}</span>}
    </>
  );
  return clickable && onClick ? (
    <button type="button" onClick={onClick} title={title} className="metric-card text-left hover:border-primary/60">{content}</button>
  ) : (
    <div className="metric-card" title={title}>{content}</div>
  );
}
