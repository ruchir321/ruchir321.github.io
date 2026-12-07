import { useEffect, useState } from 'react';

export interface ThemeToggleProps {
  showLabel?: boolean;
  className?: string;
}

type Theme = 'dark' | 'light';

function readDocumentTheme(): Theme {
  if (typeof document === 'undefined') {
    return 'light';
  }
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function applyTheme(next: Theme): void {
  if (typeof document === 'undefined') {
    return;
  }
  document.documentElement.dataset.theme = next;
  try {
    window.localStorage.setItem('theme', next);
  } catch {
    // Ignore storage failures in private browsing or restricted contexts.
  }
}

export default function ThemeToggle({ showLabel = false, className = '' }: ThemeToggleProps) {
  const [theme, setTheme] = useState<Theme>('light');

  useEffect(() => {
    setTheme(readDocumentTheme());

    const observer = new MutationObserver(() => {
      setTheme(readDocumentTheme());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'theme') {
        const next: Theme = event.newValue === 'dark' ? 'dark' : 'light';
        document.documentElement.dataset.theme = next;
        setTheme(next);
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      observer.disconnect();
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const nextTheme: Theme = theme === 'dark' ? 'light' : 'dark';

  const handleToggle = () => {
    applyTheme(nextTheme);
    setTheme(nextTheme);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      data-theme-toggle=""
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      aria-pressed={theme === 'dark'}
      className={[
        'inline-flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-rule-hairline bg-transparent text-ink-secondary transition-colors duration-[var(--duration-fast)] ease-editorial hover:border-border-strong hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-focus',
        showLabel ? 'w-full justify-start px-3 py-2 text-sm' : 'h-8 w-8',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {theme === 'dark' ? (
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2" />
          <path d="M12 20v2" />
          <path d="m4.93 4.93 1.41 1.41" />
          <path d="m17.66 17.66 1.41 1.41" />
          <path d="M2 12h2" />
          <path d="M20 12h2" />
          <path d="m6.34 17.66-1.41 1.41" />
          <path d="m19.07 4.93-1.41 1.41" />
        </svg>
      ) : (
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      )}
      {showLabel && (
        <span>{theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}</span>
      )}
    </button>
  );
}
