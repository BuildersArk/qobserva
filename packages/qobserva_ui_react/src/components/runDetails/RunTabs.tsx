import { LucideIcon } from 'lucide-react';

export interface RunTab {
  key: string;
  label: string;
  hint: string; // what this run has in the tab
  icon: LucideIcon;
}

interface Props {
  tabs: RunTab[];
  selected: string;
  onSelect: (key: string) => void;
}

/** One bar of equal tabs. Each says what is behind it, so people see there is more than the open one. */
export default function RunTabs({ tabs, selected, onSelect }: Props) {
  return (
    <div role="tablist" aria-label="Run sections" className="grid grid-flow-col auto-cols-fr gap-1.5 p-1.5 rounded-xl bg-dark-raised border border-dark-border">
      {tabs.map(({ key, label, hint, icon: Icon }) => {
        const active = key === selected;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(key)}
            className={`flex items-center gap-3 min-w-0 px-3.5 py-2.5 rounded-lg text-left transition-colors ${
              active ? 'bg-primary-dark text-white shadow-card' : 'text-dark-text hover:bg-dark-surface'
            }`}
          >
            <Icon size={20} className={`flex-shrink-0 ${active ? 'text-white' : 'text-primary'}`} />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{label}</span>
              <span className={`block text-xs truncate ${active ? 'text-white/85' : 'text-dark-text-muted'}`} title={hint}>{hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
