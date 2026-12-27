import { useEffect, useLayoutEffect, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

// What each visited page looked like, by history entry: going back restores it, a new visit starts fresh.
const memory = new Map<string, unknown>();

export function remember(entry: string, name: string, value: unknown) {
  memory.set(`${entry}:${name}`, value);
}

export function recall<T>(entry: string, name: string): T | undefined {
  return memory.get(`${entry}:${name}`) as T | undefined;
}

/** useState that keeps its value for when the user comes back to this page. */
export function useRemembered<T>(name: string, initial: T) {
  const { key } = useLocation();
  const [value, setValue] = useState<T>(() => recall<T>(key, name) ?? initial);
  useEffect(() => remember(key, name, value), [key, name, value]);
  return [value, setValue] as const;
}

/** New pages open at the top; going back returns to where the user was. */
export function useScrollMemory() {
  const { key } = useLocation();
  const type = useNavigationType();
  useLayoutEffect(() => {
    window.history.scrollRestoration = 'manual';
    if (type === 'PUSH') window.scrollTo(0, 0);
    else if (type === 'POP') window.scrollTo(0, recall<number>(key, 'scroll') ?? 0);
    const save = () => remember(key, 'scroll', window.scrollY);
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, [key, type]);
}
