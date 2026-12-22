import { useState } from 'react';

import { auditSnippet } from '../lib/meta';
import { ALL_CSS } from '../lib/stylesheets';
import { DEFAULT_THEME, useTheme } from '../lib/theme';
import { useDebounced } from '../lib/useDebounced';

import CodeEditor from './CodeEditor';
import PreviewFrame from './PreviewFrame';

import type { Example } from '../data/types';

const WIDTHS = [
  { label: 'Full', value: null },
  { label: '768', value: 768 },
  { label: '390', value: 390 },
];

// A dialog, a drawer or a menu opens over the page and adds no height to it.
const OVERLAY = /<dialog|popover|cyber-(modal|toast|dropdown|tooltip|drawer)/;

/** What the visitor has made of an example. */
export interface Draft {
  html: string;
  js: string;
}

interface PlaygroundProps {
  example: Example;
  draft: Draft;
  onDraft: (draft: Draft) => void;
  /** Why the code does not work yet. */
  pending?: string;
}

/** An example in edit mode: its markup in an editor, the result in a sandboxed frame. */
function Playground({ example, draft, onDraft, pending }: PlaygroundProps) {
  const { html, js } = draft;
  const [width, setWidth] = useState<number | null>(null);
  // The error belongs to the exact script that raised it.
  const [failure, setFailure] = useState<{ js: string; html: string; message: string } | null>(
    null
  );
  const [siteTheme] = useTheme();
  const liveHtml = useDebounced(html, 150);
  const liveJs = useDebounced(js, 400);

  const { unknown } = auditSnippet(liveHtml);
  const changed = html !== example.html || js !== (example.js ?? '');
  const error =
    failure && failure.js === liveJs && failure.html === liveHtml ? failure.message : null;

  return (
    <div className="site-playground">
      <div className="site-playground__bar">
        <div className="cyber-segmented" role="group" aria-label="Preview width">
          {WIDTHS.map((option) => (
            <button
              key={option.label}
              type="button"
              className="cyber-segmented__option"
              aria-pressed={width === option.value}
              onClick={() => setWidth(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="cyber-btn cyber-btn--sm cyber-btn--ghost"
          disabled={!changed}
          onClick={() => onDraft({ html: example.html, js: example.js ?? '' })}
        >
          Reset
        </button>
      </div>
      <div
        className="site-playground__stage"
        style={width === null ? undefined : { maxWidth: `${width}px` }}
      >
        <PreviewFrame
          title={`Live preview: ${example.title}`}
          stylesheet={ALL_CSS}
          html={liveHtml}
          js={liveJs}
          theme={siteTheme === DEFAULT_THEME ? undefined : siteTheme}
          fit={{ min: OVERLAY.test(liveHtml) ? 320 : 96, max: 720 }}
          onError={(message) => setFailure({ js: liveJs, html: liveHtml, message })}
        />
      </div>
      <p className="site-playground__status" role="status">
        {error && `Script error: ${error}`}
        {!error &&
          unknown.length > 0 &&
          `Not in the framework: ${unknown.map((name) => `.${name}`).join(', ')}`}
      </p>
      <CodeEditor
        value={html}
        language="html"
        title="HTML"
        pending={pending}
        onChange={(value) => onDraft({ html: value, js })}
      />
      {example.js && (
        <CodeEditor
          value={js}
          language="js"
          title="JavaScript"
          pending={pending}
          onChange={(value) => onDraft({ html, js: value })}
        />
      )}
    </div>
  );
}

export default Playground;
