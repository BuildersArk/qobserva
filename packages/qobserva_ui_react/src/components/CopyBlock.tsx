import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

/** Code or a command, with a Copy button. */
export default function CopyBlock({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('failed'); // the browser blocks copying, for example without HTTPS on another machine
    }
    setTimeout(() => setState('idle'), 2000);
  };
  return (
    <div className="relative rounded-lg border border-dark-border bg-dark-bg">
      <pre className="overflow-x-auto p-3.5 pr-24 text-[13px] leading-relaxed font-mono text-dark-text">{text.trimEnd()}</pre>
      <button type="button" onClick={copy} aria-label={`Copy ${label}`} className="btn-secondary absolute top-2 right-2 !px-2.5 !py-1 !text-xs inline-flex items-center gap-1.5">
        {state === 'copied' ? <Check size={13} className="text-success" /> : <Copy size={13} />}
        {state === 'copied' ? 'Copied' : state === 'failed' ? 'Select to copy' : 'Copy'}
      </button>
    </div>
  );
}
