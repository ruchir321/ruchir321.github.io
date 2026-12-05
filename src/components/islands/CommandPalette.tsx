import * as Dialog from '@radix-ui/react-dialog';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SITE } from '../../data/site';
import { applyTheme } from './ThemeToggle';

export interface CommandPaletteProps {
  mode?: 'full' | 'trigger-only';
  className?: string;
}

interface PagefindResultData {
  url: string;
  excerpt: string;
  meta?: {
    title?: string;
  };
}

interface PagefindModule {
  init?: () => Promise<void>;
  search: (query: string) => Promise<{
    results: Array<{ id: string; data: () => Promise<PagefindResultData> }>;
  }>;
}

interface PaletteItem {
  id: string;
  group: 'Search results' | 'Navigation' | 'Actions';
  label: string;
  hint?: string;
  excerpt?: string;
  keywords?: string;
  run: () => void;
}

const OPEN_EVENT = 'portfolio:open-command-palette';

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

function renderSafeExcerpt(rawHtml: string): ReactNode {
  const parts = rawHtml.split(/(<mark>[\s\S]*?<\/mark>)/gi);
  return parts.map((part, index) => {
    const markMatch = part.match(/^<mark>([\s\S]*?)<\/mark>$/i);
    if (markMatch) {
      const clean = decodeEntities(markMatch[1].replace(/<[^>]+>/g, ''));
      return (
        <mark
          key={index}
          className="rounded-sm bg-accent-soft px-0.5 font-medium text-accent-primary"
        >
          {clean}
        </mark>
      );
    }
    const clean = decodeEntities(part.replace(/<[^>]+>/g, ''));
    return <span key={index}>{clean}</span>;
  });
}

export default function CommandPalette({ mode = 'full', className = '' }: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PagefindResultData[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchUnavailable, setSearchUnavailable] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const pagefindRef = useRef<PagefindModule | null>(null);
  const pagefindLoadingRef = useRef<Promise<PagefindModule | null> | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const ensurePagefind = useCallback(async (): Promise<PagefindModule | null> => {
    if (pagefindRef.current) {
      return pagefindRef.current;
    }
    if (pagefindLoadingRef.current) {
      return pagefindLoadingRef.current;
    }

    const loader = (async () => {
      try {
        const pagefindPath = '/pagefind/pagefind.js';
        const mod = (await import(/* @vite-ignore */ pagefindPath)) as PagefindModule;
        if (typeof mod.init === 'function') {
          await mod.init();
        }
        pagefindRef.current = mod;
        return mod;
      } catch {
        setSearchUnavailable(true);
        return null;
      }
    })();

    pagefindLoadingRef.current = loader;
    return loader;
  }, []);

  useEffect(() => {
    if (mode === 'trigger-only') {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };

    const handleOpenEvent = () => {
      setOpen(true);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener(OPEN_EVENT, handleOpenEvent);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener(OPEN_EVENT, handleOpenEvent);
    };
  }, [mode]);

  useEffect(() => {
    document.documentElement.classList.toggle('overflow-hidden', open);
    return () => {
      document.documentElement.classList.remove('overflow-hidden');
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
      setSearching(false);
      setActiveIndex(0);
      return;
    }

    void ensurePagefind();
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);
    return () => window.clearTimeout(timer);
  }, [open, ensurePagefind]);

  useEffect(() => {
    document.documentElement.classList.toggle('overflow-hidden', open);
    return () => {
      document.documentElement.classList.remove('overflow-hidden');
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);

    const timer = window.setTimeout(async () => {
      const pf = await ensurePagefind();
      if (!pf || cancelled) {
        if (!cancelled) {
          setSearching(false);
        }
        return;
      }

      try {
        const response = await pf.search(trimmed);
        const top = await Promise.all(response.results.slice(0, 6).map((item) => item.data()));
        if (!cancelled) {
          setResults(top);
          setSearching(false);
        }
      } catch {
        if (!cancelled) {
          setResults([]);
          setSearching(false);
        }
      }
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query, ensurePagefind]);

  const navigate = useCallback((href: string) => {
    setOpen(false);
    window.location.assign(href);
  }, []);

  const staticItems = useMemo<PaletteItem[]>(() => {
    return [
      {
        id: 'nav-home',
        group: 'Navigation',
        label: 'Home',
        hint: '/',
        keywords: 'index overview portfolio',
        run: () => navigate('/'),
      },
      {
        id: 'nav-projects',
        group: 'Navigation',
        label: 'Projects',
        hint: '/projects/',
        keywords: 'work case studies flagship',
        run: () => navigate('/projects/'),
      },
      {
        id: 'nav-resume',
        group: 'Navigation',
        label: 'Resume',
        hint: '/resume/',
        keywords: 'cv experience education skills',
        run: () => navigate('/resume/'),
      },
      {
        id: 'nav-writing',
        group: 'Navigation',
        label: 'Writing',
        hint: '/writing/',
        keywords: 'notes essays articles blog',
        run: () => navigate('/writing/'),
      },
      {
        id: 'nav-reading',
        group: 'Navigation',
        label: 'Reading',
        hint: '/reading/',
        keywords: 'books shelf library',
        run: () => navigate('/reading/'),
      },
      {
        id: 'nav-design-system',
        group: 'Navigation',
        label: 'Design System',
        hint: '/design-system/',
        keywords: 'tokens theme primitives swatches',
        run: () => navigate('/design-system/'),
      },
      {
        id: 'action-llms',
        group: 'Actions',
        label: 'Open /llms.txt',
        hint: 'Markdown index',
        keywords: 'llm agent markdown context',
        run: () => navigate('/llms.txt'),
      },
      {
        id: 'action-copy-email',
        group: 'Actions',
        label: 'Copy email',
        hint: SITE.email,
        keywords: 'contact mail address',
        run: () => {
          void (async () => {
            try {
              await navigator.clipboard.writeText(SITE.email);
              setStatusMessage(`Copied ${SITE.email}`);
            } catch {
              setStatusMessage(`Email: ${SITE.email}`);
            }
          })();
        },
      },
      {
        id: 'action-toggle-theme',
        group: 'Actions',
        label: 'Toggle theme',
        hint: 'Dark / Light',
        keywords: 'color mode appearance dark light',
        run: () => {
          const current = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
          const next = current === 'dark' ? 'light' : 'dark';
          applyTheme(next);
          setStatusMessage(`Switched to ${next} theme`);
        },
      },
    ];
  }, [navigate]);

  const allItems = useMemo<PaletteItem[]>(() => {
    const trimmed = query.trim().toLowerCase();
    const filteredStatic = trimmed
      ? staticItems.filter((item) =>
          `${item.label} ${item.hint ?? ''} ${item.keywords ?? ''}`.toLowerCase().includes(trimmed),
        )
      : staticItems;

    const searchItems: PaletteItem[] = results.map((result, idx) => ({
      id: `search-${idx}-${result.url}`,
      group: 'Search results',
      label: result.meta?.title || result.url,
      hint: result.url,
      excerpt: result.excerpt,
      run: () => navigate(result.url),
    }));

    return [...searchItems, ...filteredStatic];
  }, [query, results, staticItems, navigate]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, results.length]);

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (allItems.length === 0) {
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % allItems.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + allItems.length) % allItems.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      allItems[activeIndex]?.run();
    }
  };

  if (mode === 'trigger-only') {
    return (
      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent(OPEN_EVENT))}
        className={[
          'inline-flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm border border-border-strong bg-bg-elevated px-3 py-2 text-sm text-ink-secondary transition-colors duration-[var(--duration-fast)] ease-editorial hover:border-accent-primary hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-focus',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <span>Search &amp; commands</span>
        <kbd
          aria-hidden="true"
          className="rounded-sm border border-border-hairline bg-bg-surface px-1.5 py-0.5 font-mono text-[0.68rem] text-ink-muted"
        >
          ⌘K
        </kbd>
      </button>
    );
  }

  const groups: Array<PaletteItem['group']> = ['Search results', 'Navigation', 'Actions'];

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          data-command-palette-trigger=""
          className={[
            'inline-flex h-8 cursor-pointer items-center gap-2 rounded-sm border border-border-strong bg-bg-elevated px-2.5 text-xs text-ink-secondary transition-colors duration-[var(--duration-fast)] ease-editorial hover:border-accent-primary hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-focus',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <span>Search</span>
          <kbd
            aria-hidden="true"
            className="font-mono text-[0.68rem] tracking-[0.04em] text-ink-muted"
          >
            ⌘K
          </kbd>
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 bg-bg-canvas/80 backdrop-blur-xs"
        />
        <Dialog.Content
          aria-describedby="command-palette-description"
          className="fixed top-[12vh] left-1/2 z-50 w-[min(92vw,38rem)] -translate-x-1/2 overflow-hidden rounded-lg border border-border-strong bg-bg-elevated text-ink-primary shadow-lg focus:outline-none"
        >
          <Dialog.Title className="sr-only">Command palette and site search</Dialog.Title>
          <Dialog.Description id="command-palette-description" className="sr-only">
            Search site pages with Pagefind or trigger navigation and theme actions.
          </Dialog.Description>

          <div className="flex items-center gap-3 border-b border-border-hairline px-4 py-3">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="shrink-0 text-ink-muted"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <label htmlFor="command-palette-input" className="sr-only">
              Search pages or commands
            </label>
            <input
              ref={inputRef}
              id="command-palette-input"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Search projects, writing, or run a command..."
              autoComplete="off"
              className="w-full bg-transparent text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
            />
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close command palette"
                className="shrink-0 cursor-pointer rounded-sm border border-border-hairline bg-bg-surface px-2 py-0.5 font-mono text-[0.68rem] text-ink-muted transition-colors duration-[var(--duration-fast)] ease-editorial hover:border-border-strong hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-focus"
              >
                ESC
              </button>
            </Dialog.Close>
          </div>

          <div className="max-h-[60vh] overflow-y-auto p-2">
            {searching && (
              <p className="px-3 py-2 font-mono text-xs text-ink-muted">Searching index...</p>
            )}

            {searchUnavailable && query.trim().length > 0 && (
              <p className="px-3 py-2 text-xs text-ink-muted">
                Static search index loads after running npm run build.
              </p>
            )}

            {groups.map((group) => {
              const groupItems = allItems.filter((item) => item.group === group);
              if (groupItems.length === 0) {
                return null;
              }

              return (
                <div key={group} className="mb-2 last:mb-0">
                  <p className="px-3 py-1.5 font-mono text-[0.68rem] font-medium uppercase tracking-[0.08em] text-ink-muted">
                    {group}
                  </p>
                  <ul role="listbox" aria-label={group} className="space-y-0.5">
                    {groupItems.map((item) => {
                      const flatIndex = allItems.findIndex((candidate) => candidate.id === item.id);
                      const isActive = flatIndex === activeIndex;
                      return (
                        <li key={item.id} role="option" aria-selected={isActive}>
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIndex(flatIndex)}
                            onClick={item.run}
                            className={[
                              'flex w-full cursor-pointer flex-col gap-1 rounded-md px-3 py-2 text-left transition-colors duration-[var(--duration-fast)] ease-editorial focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-focus',
                              isActive
                                ? 'bg-accent-soft text-ink-primary'
                                : 'text-ink-secondary hover:bg-bg-surface hover:text-ink-primary',
                            ].join(' ')}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <span
                                className={[
                                  'text-sm font-medium',
                                  isActive ? 'text-accent-primary' : 'text-ink-primary',
                                ].join(' ')}
                              >
                                {item.label}
                              </span>
                              {item.hint && (
                                <span className="shrink-0 font-mono text-[0.7rem] text-ink-muted">
                                  {item.hint}
                                </span>
                              )}
                            </div>
                            {item.excerpt && (
                              <p className="line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                                {renderSafeExcerpt(item.excerpt)}
                              </p>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}

            {!searching && allItems.length === 0 && (
              <p className="px-3 py-6 text-center text-sm text-ink-muted">
                No matching pages or commands for &ldquo;{query.trim()}&rdquo;.
              </p>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-border-hairline bg-bg-surface px-4 py-2 font-mono text-[0.7rem] text-ink-muted">
            <span role="status" aria-live="polite">
              {statusMessage || 'Arrow keys to move, Enter to select'}
            </span>
            <span>Pagefind static index</span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
