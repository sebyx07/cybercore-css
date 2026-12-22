import { GRAMMAR, highlight } from '../lib/highlight';

import type { CodeLanguage } from '../lib/highlight';

/** Source code as coloured spans, for inside a `<pre>`. */
function Highlighted({ code, language }: { code: string; language: CodeLanguage }) {
  return (
    <>
      {highlight(code, GRAMMAR[language]).map((token, index) => (
        // eslint-disable-next-line @eslint-react/no-array-index-key -- tokens never reorder
        <span key={index} className={`site-tok site-tok--${token.kind}`}>
          {token.text}
        </span>
      ))}
    </>
  );
}

export default Highlighted;
