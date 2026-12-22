import { useCopy } from '../lib/useCopy';

interface CopyButtonProps {
  text: string;
  /** What gets copied, for screen readers: "Copy npm install command". */
  label: string;
  className?: string;
  /** Visible text before anything is copied. */
  idle?: string;
  /** Why the text is of no use yet. Shown next to the button, which is then disabled. */
  pending?: string;
}

const DONE = { copied: 'Copied', failed: 'Copy failed' } as const;

function CopyButton({ text, label, className = '', idle = 'Copy', pending }: CopyButtonProps) {
  const [state, copy] = useCopy(text);
  const announcement =
    state === 'copied' ? 'Copied to clipboard' : state === 'failed' ? 'Copy failed' : '';

  return (
    <>
      {pending && <span className="site-pending">{pending}</span>}
      <button
        type="button"
        className={`cyber-btn cyber-btn--sm site-copy ${className}`.trim()}
        data-state={state}
        aria-label={label}
        disabled={pending !== undefined}
        onClick={copy}
      >
        {state === 'idle' ? idle : DONE[state]}
      </button>
      <span className="cyber-sr-only" role="status">
        {announcement}
      </span>
    </>
  );
}

export default CopyButton;
