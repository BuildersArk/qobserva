import { Moon, Sun } from 'lucide-react';
import { setTheme, useTheme } from '../utils/theme';

export default function ThemeToggle() {
  const next = useTheme() === 'dark' ? 'light' : 'dark';
  const Icon = next === 'light' ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Switch to the ${next} theme`}
      title={`Switch to the ${next} theme`}
      className="p-2 rounded-lg text-dark-text-muted hover:text-dark-text hover:bg-dark-raised transition-colors"
    >
      <Icon size={18} />
    </button>
  );
}
