import { useCopy } from '../lib/useCopy';

interface CopyButtonProps {
  text: string;
  /** What gets copied, for screen readers: "Copy npm install command". */
  label: string;
  className?: string;
  /** Visible text before anything is copied. */
  idle?: string;
}

const DONE = { copied: 'Copied', failed: 'Copy failed' } as const;

function CopyButton({ text, label, className = '', idle = 'Copy' }: CopyButtonProps) {
  const [state, copy] = useCopy(text);
  const announcement =
    state === 'copied' ? 'Copied to clipboard' : state === 'failed' ? 'Copy failed' : '';

  return (
    <>
      <button
        type="button"
        className={`cyber-btn cyber-btn--sm site-copy ${className}`.trim()}
        data-state={state}
        aria-label={label}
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
