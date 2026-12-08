import { motion } from 'motion/react';
import type React from 'react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { REVEAL_SPRING, RISE_IN, useReveal } from './reveal';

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
      <span className="text">
        {command.split(' ').map((word, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the words never reorder.
          <Fragment key={i}>
            {i ? ' ' : ''}
            <span className="word">{word}</span>
          </Fragment>
        ))}
      </span>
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
  note: React.ReactNode;
}

const TOKEN =
  /(\/\/[^\n]*)|('[^'\n]*'|"[^"\n]*")|(<\/?[A-Z][A-Za-z]*|<\/?>|\/>)|\b(import|from|export|function|const|return)\b|\b(\d+(?:\.\d+)?)\b|([A-Za-z_]\w*)(?==)/g;
const KINDS = ['comment', 'string', 'tag', 'keyword', 'number', 'attr'] as const;

/** A small highlighter: comments, strings, JSX tags, keywords, numbers and props. */
function highlight(code: string) {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const match of code.matchAll(TOKEN)) {
    const at = match.index ?? 0;
    if (at > last) out.push(code.slice(last, at));
    const kind = KINDS[match.slice(1).findIndex(Boolean)] ?? 'plain';
    out.push(
      <span key={at} className={`tok-${kind}`}>
        {match[0]}
      </span>,
    );
    last = at + match[0].length;
  }
  out.push(code.slice(last));
  return out;
}

export function Install({ tabs }: { tabs: Tab[] }) {
  const [active, setActive] = useState(0);
  const [copied, copy] = useCopy();
  const steps = useReveal(0.12, 0.15);
  const tab = tabs[active] ?? tabs[0];
  if (!tab) return null;
  return (
    <div className="install-body">
      <div className="tabs" role="tablist" aria-label="Platform">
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
      </div>
      <motion.ol className="steps" {...steps}>
        <motion.li variants={RISE_IN} transition={REVEAL_SPRING}>
          <span className="step-no">1</span>
          <div>
            <h3>Add the package</h3>
            <CopyCommand command={tab.command} />
          </div>
        </motion.li>
        <motion.li variants={RISE_IN} transition={REVEAL_SPRING}>
          <span className="step-no">2</span>
          <div>
            <h3>Give it a stick to follow</h3>
            <div className="editor">
              <div className="editor-bar">
                <span>Assistant.tsx</span>
                <button type="button" className="copy-code" onClick={() => copy(tab.code)}>
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre>
                <code>{highlight(tab.code)}</code>
              </pre>
            </div>
          </div>
        </motion.li>
        <motion.li variants={RISE_IN} transition={REVEAL_SPRING}>
          <span className="step-no">3</span>
          <div>
            <h3>Steer it with anything</h3>
            <p className="note">{tab.note}</p>
          </div>
        </motion.li>
      </motion.ol>
    </div>
  );
}
