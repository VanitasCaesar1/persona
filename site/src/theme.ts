import { useCallback, useSyncExternalStore } from 'react';

export type Scheme = 'light' | 'dark';
const DARK = '(prefers-color-scheme: dark)';

function subscribe(onChange: () => void) {
  const media = matchMedia(DARK);
  const observer = new MutationObserver(onChange);
  media.addEventListener('change', onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => {
    media.removeEventListener('change', onChange);
    observer.disconnect();
  };
}

function current(): Scheme {
  const chosen = document.documentElement.dataset.theme;
  if (chosen === 'light' || chosen === 'dark') return chosen;
  return matchMedia(DARK).matches ? 'dark' : 'light';
}

/** The page's scheme (a saved choice, else the system's), and a toggle that remembers it. */
export function useScheme(): [Scheme, () => void] {
  const scheme = useSyncExternalStore(subscribe, current, () => 'light' as const);
  const toggle = useCallback(() => {
    const next = current() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('persona-theme', next);
    } catch {}
  }, []);
  return [scheme, toggle];
}
