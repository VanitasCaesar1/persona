import { useEffect, useRef, useState } from 'react';

/** A button that copies its text, and says so for a moment. */
function useCopy() {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1400);
    });
  };
  return [copied, copy] as const;
}

export function CopyCommand({ command }: { command: string }) {
  const [copied, copy] = useCopy();
  return (
    <button
      type="button"
      className="command"
      onClick={() => copy(command)}
      aria-label={`Copy ${command}`}
    >
      <span className="prompt">$</span>
      <span className="text">{command}</span>
      <span className="copy" aria-live="polite">
        {copied ? 'Copied' : 'Copy'}
      </span>
    </button>
  );
}

interface Tab {
  label: string;
  command: string;
  code: string;
}

export function Code({ tabs }: { tabs: Tab[] }) {
  const [active, setActive] = useState(0);
  const [copied, copy] = useCopy();
  const tab = tabs[active] ?? tabs[0];
  if (!tab) return null;
  return (
    <div className="code">
      <div className="tabs" role="tablist">
        {tabs.map((t, i) => (
          <button
            key={t.label}
            type="button"
            role="tab"
            aria-selected={i === active}
            onClick={() => setActive(i)}
          >
            {t.label}
          </button>
        ))}
        <button type="button" className="copy-code" onClick={() => copy(tab.code)}>
          {copied ? 'Copied' : 'Copy code'}
        </button>
      </div>
      <CopyCommand command={tab.command} />
      <pre>
        <code>{tab.code}</code>
      </pre>
    </div>
  );
}
