import { useEffect, useRef, useState } from 'react';

export interface CopyMarkdownControlProps {
  mdHref: string;
  className?: string;
}

type CopyState = 'idle' | 'copying' | 'copied' | 'error';

export default function CopyMarkdownControl({ mdHref, className = '' }: CopyMarkdownControlProps) {
  const [state, setState] = useState<CopyState>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }

    setState('copying');
    try {
      const response = await fetch(mdHref, { headers: { Accept: 'text/markdown, text/plain' } });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const markdown = await response.text();
      await navigator.clipboard.writeText(markdown);
      setState('copied');
      timerRef.current = window.setTimeout(() => {
        setState('idle');
      }, 2500);
    } catch {
      setState('error');
      timerRef.current = window.setTimeout(() => {
        setState('idle');
      }, 3000);
    }
  };

  return (
    <div
      data-copy-markdown-control=""
      data-pagefind-ignore=""
      className={[
        'inline-flex flex-wrap items-center gap-2 rounded-md border border-border-hairline bg-bg-surface px-2.5 py-1.5 text-xs',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <button
        type="button"
        onClick={handleCopy}
        disabled={state === 'copying'}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-border-strong bg-bg-elevated px-2.5 py-1 font-medium text-ink-primary transition-colors duration-[var(--duration-fast)] ease-editorial hover:border-accent-primary hover:text-accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-focus disabled:cursor-not-allowed disabled:opacity-60"
      >
        {state === 'copied' ? (
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-accent-primary"
            aria-hidden="true"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        ) : (
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
            <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
          </svg>
        )}
        <span>
          {state === 'copying'
            ? 'Copying...'
            : state === 'copied'
              ? 'Copied Markdown'
              : state === 'error'
                ? 'Copy failed'
                : 'Copy as Markdown'}
        </span>
      </button>

      <a
        href={mdHref}
        className="px-1.5 py-1 font-mono text-[0.72rem] text-ink-muted underline decoration-border-hairline underline-offset-4 transition-colors duration-[var(--duration-fast)] ease-editorial hover:text-ink-primary hover:decoration-accent-primary"
      >
        .md
      </a>

      <span className="text-border-strong" aria-hidden="true">
        /
      </span>

      <a
        href="/llms.txt"
        className="px-1.5 py-1 font-mono text-[0.72rem] text-ink-muted underline decoration-border-hairline underline-offset-4 transition-colors duration-[var(--duration-fast)] ease-editorial hover:text-ink-primary hover:decoration-accent-primary"
      >
        /llms.txt
      </a>

      <span role="status" aria-live="polite" className="sr-only">
        {state === 'copied'
          ? 'Copied Markdown'
          : state === 'error'
            ? 'Failed to copy Markdown'
            : ''}
      </span>
    </div>
  );
}
