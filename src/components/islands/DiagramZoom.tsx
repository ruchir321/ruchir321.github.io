import * as Dialog from '@radix-ui/react-dialog';
import { type ReactNode, useEffect, useState } from 'react';

export interface DiagramZoomProps {
  title: string;
  caption?: string;
  children: ReactNode;
  className?: string;
}

export default function DiagramZoom({
  title,
  caption,
  children,
  className = '',
}: DiagramZoomProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('overflow-hidden', open);
    return () => {
      document.documentElement.classList.remove('overflow-hidden');
    };
  }, [open]);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <figure
        data-diagram-zoom=""
        className={[
          'my-6 overflow-hidden rounded-lg border border-border-hairline bg-bg-surface',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline bg-bg-elevated px-4 py-2.5">
          <span className="font-mono text-xs font-medium uppercase tracking-[0.06em] text-ink-secondary">
            {title}
          </span>
          <Dialog.Trigger asChild>
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-border-strong bg-bg-surface px-2.5 py-1 font-mono text-[0.72rem] text-ink-secondary transition-colors duration-[var(--duration-fast)] ease-editorial hover:border-accent-primary hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-focus"
            >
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
                <path d="M15 3h6v6" />
                <path d="M9 21H3v-6" />
                <path d="m21 3-7 7" />
                <path d="m3 21 7-7" />
              </svg>
              <span>Expand diagram</span>
            </button>
          </Dialog.Trigger>
        </div>

        <div className="overflow-x-auto p-4 sm:p-5">{children}</div>

        {caption && (
          <figcaption className="border-t border-border-hairline px-4 py-2.5 text-xs leading-relaxed text-ink-muted">
            {caption}
          </figcaption>
        )}
      </figure>

      <Dialog.Portal>
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 bg-bg-canvas/85 backdrop-blur-xs"
        />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[min(94vw,68rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-lg border border-border-strong bg-bg-elevated text-ink-primary shadow-xl focus:outline-none">
          <div className="flex items-start justify-between gap-4 border-b border-border-hairline px-5 py-4">
            <div className="space-y-1">
              <Dialog.Title className="font-display text-xl font-medium text-ink-primary">
                {title}
              </Dialog.Title>
              {caption ? (
                <Dialog.Description className="text-xs leading-relaxed text-ink-muted">
                  {caption}
                </Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">
                  Expanded view of {title}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close expanded diagram"
                className="shrink-0 cursor-pointer rounded-sm border border-border-strong bg-bg-surface px-2.5 py-1 font-mono text-xs text-ink-secondary transition-colors duration-[var(--duration-fast)] ease-editorial hover:border-accent-primary hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-focus"
              >
                Close
              </button>
            </Dialog.Close>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label={`Expanded diagram: ${title}`}
            className="flex-1 overflow-auto bg-bg-surface p-6 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring-focus"
          >
            <div className="mx-auto w-full min-w-[32rem]">{children}</div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
