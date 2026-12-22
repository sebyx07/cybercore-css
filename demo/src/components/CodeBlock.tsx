import CopyButton from './CopyButton';
import Highlighted from './Highlighted';

import type { CodeLanguage } from '../lib/highlight';

interface CodeBlockProps {
  code: string;
  language?: CodeLanguage;
  /** Short name shown in the header and used to label the copy button. */
  title?: string;
}

function CodeBlock({ code, language = 'html', title }: CodeBlockProps) {
  const source = code.trim();
  const name = title ?? language.toUpperCase();

  return (
    <div className="site-code">
      <div className="site-code__bar">
        <span className="site-code__title">{name}</span>
        <CopyButton text={source} label={`Copy ${name} code`} />
      </div>
      {/* A scrollable region has to be reachable by keyboard. */}
      {/* eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex */}
      <pre className="site-code__pre" tabIndex={0} role="group" aria-label={`${name} code`}>
        <code>
          <Highlighted code={source} language={language} />
        </code>
      </pre>
    </div>
  );
}

export default CodeBlock;
