import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

interface BackdropProps {
  title: string;
  backLabel: string;
  backContent: ReactNode;
  children: ReactNode;
}

function Backdrop({ title, backLabel, backContent, children }: BackdropProps) {
  const [isRevealed, setIsRevealed] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const backContentId = useId();

  function conceal() {
    setIsRevealed(false);
    toggleRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' && isRevealed) {
      conceal();
    }
  }

  return (
    <section
      aria-labelledby={titleId}
      onKeyDown={handleKeyDown}
      className="flex flex-col bg-deep text-canvas"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-gutter md:px-gutter-wide">
        <h2
          id={titleId}
          className="min-w-0 font-display text-heading wrap-break-word uppercase"
        >
          {title}
        </h2>
        <button
          ref={toggleRef}
          type="button"
          aria-expanded={isRevealed}
          aria-controls={backContentId}
          onClick={() => setIsRevealed(!isRevealed)}
          className="flex min-h-control cursor-pointer items-center gap-2 text-sm font-medium text-accent outline-accent"
        >
          {backLabel}
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className={`size-4 fill-none stroke-current motion-safe:transition-transform ${isRevealed ? 'rotate-180' : ''}`}
          >
            <path d="M3 6l5 5 5-5" strokeWidth="1.5" />
          </svg>
        </button>
      </div>
      <div
        id={backContentId}
        inert={!isRevealed}
        className={`grid motion-safe:transition-[grid-template-rows] motion-safe:duration-300 ${isRevealed ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="px-gutter pb-gutter md:px-gutter-wide">
            {backContent}
          </div>
        </div>
      </div>
      <div onClick={isRevealed ? conceal : undefined} className="grid grow">
        <div
          inert={isRevealed}
          className="bg-surface p-gutter text-ink transition-opacity inert:opacity-60 md:p-gutter-wide"
        >
          {children}
        </div>
      </div>
    </section>
  );
}

export default Backdrop;
