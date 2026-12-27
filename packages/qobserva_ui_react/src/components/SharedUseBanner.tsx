import { useState } from 'react';
import { Info, X } from 'lucide-react';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

// Shown when the dashboard is opened from another machine. Decided here in the browser from
// the page address; nothing is sent anywhere.
export default function SharedUseBanner() {
  const [closed, setClosed] = useState(false);
  if (closed || LOCAL_HOSTS.includes(window.location.hostname)) return null;
  return (
    <div className="flex items-center gap-3 px-8 py-2 text-sm bg-dark-surface border-b border-dark-border text-dark-text-muted">
      <Info size={16} className="text-primary flex-shrink-0" />
      <span className="flex-1">
        QObserva Local is for one person. Working as a team?{' '}
        <a href="mailto:support@qobserva.com" className="text-primary hover:underline">Contact support@qobserva.com</a>
      </span>
      <button type="button" onClick={() => setClosed(true)} aria-label="Close" className="hover:text-dark-text">
        <X size={16} />
      </button>
    </div>
  );
}
