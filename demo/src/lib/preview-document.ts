/**
 * The document inside a preview frame. The frame is sandboxed without
 * `allow-same-origin`: whatever is typed into it runs in an opaque origin, with
 * no access to this site's storage, cookies or DOM. The two sides only talk
 * through a MessageChannel the document opens as it loads, and its own policy
 * blocks the network apart from this site's files and Google Fonts.
 */

export const FRAME_SANDBOX = 'allow-scripts allow-forms';

/** What the page sends into the frame. */
export interface PreviewContent {
  html: string;
  /** Extra CSS, applied after the framework, as a user's stylesheet would be. */
  css?: string;
  js?: string;
  /** Google Fonts stylesheet for families outside the default set. */
  fonts?: string;
  /** Value for `data-theme` on the root element. */
  theme?: string;
}

// Runs inside the frame. Links and forms go nowhere: a preview is not a browser. Links to a
// place in the markup scroll there: a srcdoc document would load this site's page instead.
const BOOTSTRAP = `
const root = document.documentElement;
const { port1: port, port2: outside } = new MessageChannel();
const post = (message) => port.postMessage(message);
let shown;
let started = false;
port.onmessage = (event) => {
  const { id, html, css, js, fonts, theme } = event.data;
  if (theme) root.dataset.theme = theme;
  else delete root.dataset.theme;
  document.getElementById('user-css').textContent = css || '';
  const link = document.getElementById('user-fonts');
  if (fonts && link.href !== fonts) link.href = fonts;
  // New CSS alone keeps the page as the visitor left it: open sections, typed text.
  if (html !== shown) {
    shown = html;
    const draft = document.createElement('template');
    draft.innerHTML = html;
    // The browser refuses autofocus in a frame and complains. A dialog still reads the attribute
    // when it opens, so it goes back on once the markup is in.
    const autofocus = [...draft.content.querySelectorAll('[autofocus]')];
    for (const element of autofocus) element.removeAttribute('autofocus');
    document.body.replaceChildren(draft.content);
    for (const element of autofocus) element.setAttribute('autofocus', '');
  }
  post({ type: 'shown', id });
  // Once per document: a new theme is no reason to run it again.
  if (js && !started) {
    started = true;
    const script = document.createElement('script');
    // A function body, as the page itself runs it: \`return\` is allowed.
    script.textContent = '(function () {' + js + '\\n})()';
    document.body.append(script);
  }
};
const fail = (message) => post({ type: 'error', message });
addEventListener('error', (event) => fail(String(event.message)));
addEventListener('unhandledrejection', (event) => fail('Uncaught (in promise) ' + event.reason));
addEventListener('click', (event) => {
  const href = event.target.closest('a[href]')?.getAttribute('href');
  if (href === undefined || event.defaultPrevented) return;
  event.preventDefault();
  if (!href.startsWith('#')) return;
  // On the page, an example links to its own id. Here it is all there is: the top.
  const target = document.getElementById(href.slice(1)) ?? document.body;
  target.scrollIntoView();
  target.focus({ preventScroll: true });
  if (document.activeElement === target) return;
  // As the browser does it for a real link: the next Tab goes on from the target.
  target.tabIndex = -1;
  target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
  target.focus({ preventScroll: true });
});
addEventListener('submit', (event) => {
  const method = event.submitter?.getAttribute('formmethod') ?? event.target.getAttribute('method');
  if (method?.toLowerCase() !== 'dialog') event.preventDefault();
});
new ResizeObserver(() => post({ type: 'size', height: root.offsetHeight })).observe(root);
parent.postMessage('hello', '*', [outside]);
`;

export function previewDocument(stylesheet: string, fonts: string, origin: string): string {
  const policy = [
    "default-src 'none'",
    `style-src ${origin} https://fonts.googleapis.com 'unsafe-inline'`,
    'font-src https://fonts.gstatic.com',
    `img-src ${origin} data:`,
    "script-src 'unsafe-inline'",
    "form-action 'none'",
    "base-uri 'none'",
  ].join('; ');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Preview</title>
<link rel="stylesheet" href="${fonts.replace(/&/g, '&amp;')}">
<link rel="stylesheet" id="user-fonts">
<link rel="stylesheet" href="${new URL(stylesheet, origin).href}">
<style>
@layer base { body { min-height: 0; padding: var(--space-md); } }
</style>
<style id="user-css"></style>
</head>
<body></body>
<script>${BOOTSTRAP}</script>
</html>`;
}

export type FrameMessage =
  | { type: 'shown'; id: number }
  | { type: 'size'; height: number }
  | { type: 'error'; message: string };

/** Checks a message from the frame. The code in it is the visitor's, so nothing is assumed. */
export function parseFrameMessage(data: unknown): FrameMessage | null {
  if (typeof data !== 'object' || data === null || !('type' in data)) return null;
  if (data.type === 'shown' && 'id' in data && typeof data.id === 'number') {
    return { type: 'shown', id: data.id };
  }
  if (data.type === 'size' && 'height' in data && typeof data.height === 'number') {
    return Number.isFinite(data.height) ? { type: 'size', height: data.height } : null;
  }
  if (data.type === 'error' && 'message' in data && typeof data.message === 'string') {
    return { type: 'error', message: data.message.slice(0, 300) };
  }
  return null;
}
