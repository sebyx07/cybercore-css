import { lazy, Suspense, useEffect, useRef, useState } from 'react';

import { auditSnippet } from '../lib/meta';
import { SITE_URL } from '../site';

import CodeBlock from './CodeBlock';
import PageFallback from './PageFallback';
import RichText from './RichText';

import type { Example as ExampleData } from '../data/types';
import type { Draft } from './Playground';
import type { SyntheticEvent } from 'react';

const Playground = lazy(() => import('./Playground'));

interface ExampleProps {
  example: ExampleData;
  /** Heading level of the example title. */
  as?: 'h2' | 'h3';
}

/**
 * One example, from one string: the preview is the snippet's own markup, so
 * the code below it is what produced what the reader sees. Pictures of this
 * site get their full address there, so a copy shows them too.
 */
function Example({ example, as: Heading = 'h3' }: ExampleProps) {
  const previewRef = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(false);
  const { html, js } = example;
  // Kept here, so that it is still there when the editor opens again.
  const [draft, setDraft] = useState<Draft>({ html, js: js ?? '' });
  const { optionalModules } = auditSnippet(html);
  const code = html.split(`src="${new URL(SITE_URL).pathname}/`).join(`src="${SITE_URL}/`);

  useEffect(() => {
    const element = previewRef.current;
    if (!element || !js) return;
    // Fresh nodes each run, so listeners from an earlier run cannot stack up.
    element.innerHTML = html;
    try {
      // The snippet is the docs' own source, shown to the reader verbatim.
      // eslint-disable-next-line @typescript-eslint/no-implied-eval
      (new Function(js) as () => void)();
    } catch (error) {
      console.error(`Example "${example.id}" script failed`, error);
    }
    // Until here the markup is replaced once more. tests/visual/behaviour.spec.ts waits for this.
    element.dataset.live = '';
  }, [html, js, example.id, editing]);

  // A preview is not the page of the visitor's site: a form in it goes nowhere. One that closes its
  // dialog works, and so does the script of an example, which has had the event before.
  const onSubmit = (event: SyntheticEvent<HTMLDivElement>) => {
    const form = event.target as HTMLFormElement;
    if (form.getAttribute('method') !== 'dialog') event.preventDefault();
  };

  return (
    <section className="site-example" id={example.id} aria-labelledby={`${example.id}-title`}>
      <div className="site-example__head">
        <Heading className="site-example__title" id={`${example.id}-title`}>
          <a href={`#${example.id}`}>{example.title}</a>
        </Heading>
        <button
          type="button"
          className="cyber-btn cyber-btn--sm"
          aria-pressed={editing}
          aria-label={`Edit ${example.title}`}
          onClick={() => setEditing(!editing)}
        >
          Edit
        </button>
      </div>
      {example.description && (
        <p className="site-example__text">
          <RichText text={example.description} />
        </p>
      )}
      {editing ? (
        <Suspense fallback={<PageFallback />}>
          <Playground example={example} draft={draft} onDraft={setDraft} />
        </Suspense>
      ) : (
        <div
          ref={previewRef}
          className="site-example__preview"
          onSubmit={onSubmit}
          // Markup comes from the docs data files in this repo, never from users.
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )}
      {optionalModules.length > 0 && (
        <p className="site-example__note">
          Not in the default stylesheet. Load{' '}
          {optionalModules.map((id, index) => (
            <span key={id}>
              {index > 0 && ', '}
              <RichText text={`\`dist/modules/${id}.min.css\``} />
            </span>
          ))}{' '}
          next to it.
        </p>
      )}
      {!editing && <CodeBlock code={code} language="html" title="HTML" />}
      {!editing && js && <CodeBlock code={js} language="js" title="JavaScript" />}
    </section>
  );
}

export default Example;
