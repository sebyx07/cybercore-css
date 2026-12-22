import { useId } from 'react';

import CopyButton from './CopyButton';
import Highlighted from './Highlighted';

import type { CodeLanguage } from '../lib/highlight';

interface CodeEditorProps {
  value: string;
  language: CodeLanguage;
  title: string;
  /** Why the code does not work yet: CopyButton shows it. */
  pending?: string;
  onChange: (value: string) => void;
}

/**
 * A textarea over its own highlighted copy. Both share one grid cell and one
 * scroller, so they cannot drift apart. Tab keeps moving focus: an editor that
 * swallows it is a keyboard trap.
 */
function CodeEditor({ value, language, title, pending, onChange }: CodeEditorProps) {
  const id = useId();

  return (
    <div className="site-code site-editor">
      <div className="site-code__bar">
        <label className="site-code__title" htmlFor={id}>
          Edit {title}
        </label>
        <CopyButton text={value} label={`Copy edited ${title} code`} pending={pending} />
      </div>
      <div className="site-editor__scroll">
        <pre className="site-editor__layer" aria-hidden="true">
          <Highlighted code={value} language={language} />
          {/* A trailing newline has no height of its own in a pre. */}
          {'\n'}
        </pre>
        <textarea
          id={id}
          className="site-editor__layer site-editor__input"
          value={value}
          spellCheck={false}
          autoCapitalize="none"
          autoComplete="off"
          wrap="off"
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </div>
  );
}

export default CodeEditor;
