import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { FRAME_SANDBOX, parseFrameMessage, previewDocument } from '../lib/preview-document';
import { FONTS_HREF } from '../site';

import type { PreviewContent } from '../lib/preview-document';

interface PreviewFrameProps extends PreviewContent {
  /** Accessible name of the frame. */
  title: string;
  /** URL of the framework build to load. */
  stylesheet: string;
  className?: string;
  /** Follow the height of the content, between these two pixel values. */
  fit?: { min: number; max: number };
  onError?: (message: string) => void;
}

/** How long a document has to say that it shows what it was sent. */
const ANSWER_WITHIN = 1000;

/** A live preview in its own sandboxed document. Markup and CSS swap in without a reload. */
function PreviewFrame(props: PreviewFrameProps) {
  const { stylesheet, html, css, js, fonts, theme } = props;
  // The visitor's code can take the frame to another page. That one does not answer, and a new
  // frame shows the content then: once after each change of it, also back to an earlier text. Not
  // again without a change, because the content may be what leaves.
  const content = JSON.stringify([html, css, js, fonts, theme]);
  const [frame, setFrame] = useState({ content, retry: false, count: 0 });
  if (frame.content !== content) setFrame({ ...frame, content, retry: true });
  const onSilence = useCallback(() => {
    setFrame((current) =>
      current.retry ? { ...current, retry: false, count: current.count + 1 } : current
    );
  }, []);

  // A script can leave listeners and timers behind, so each version gets a fresh frame.
  const version = js ? `${stylesheet}\n${js}\n${html}` : stylesheet;
  return <Frame key={`${frame.count}\n${version}`} {...props} onSilence={onSilence} />;
}

function Frame({
  title,
  stylesheet,
  className,
  fit,
  onError,
  onSilence,
  html,
  css,
  js,
  fonts,
  theme,
}: PreviewFrameProps & { onSilence: () => void }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const sentRef = useRef(0);
  const [port, setPort] = useState<MessagePort | null>(null);
  const [height, setHeight] = useState(0);
  const [loads, setLoads] = useState(0);

  const document = useMemo(
    () => previewDocument(stylesheet, FONTS_HREF, window.location.origin),
    [stylesheet]
  );

  // A layout effect: Safari can load the frame before the other effects have run.
  useLayoutEffect(() => {
    if (port) return;
    // Only the document above can say hello first, before it has any of the visitor's code.
    // The code may take the frame to another site later: that page gets no channel.
    const onHello = (event: MessageEvent<unknown>) => {
      if (event.source === frameRef.current?.contentWindow) setPort(event.ports[0] ?? null);
    };
    window.addEventListener('message', onHello);
    return () => window.removeEventListener('message', onHello);
  }, [port]);

  useEffect(() => {
    if (!port) return;
    const onMessage = (event: MessageEvent<unknown>) => {
      const message = parseFrameMessage(event.data);
      if (message?.type === 'size') setHeight(message.height);
      else if (message?.type === 'error') onError?.(message.message);
    };
    port.addEventListener('message', onMessage);
    port.start();
    return () => port.removeEventListener('message', onMessage);
  }, [port, onError]);

  // Again after each load: the frame may have gone elsewhere after its last answer.
  useEffect(() => {
    if (!port) return;
    const id = ++sentRef.current;
    const timer = window.setTimeout(onSilence, ANSWER_WITHIN);
    const onAnswer = (event: MessageEvent<unknown>) => {
      const message = parseFrameMessage(event.data);
      // The answer to an earlier content can come late, when the frame has already gone.
      if (message?.type === 'shown' && message.id === id) window.clearTimeout(timer);
    };
    port.addEventListener('message', onAnswer);
    const content: PreviewContent = { html, css, js, fonts, theme };
    port.postMessage({ id, ...content });
    return () => {
      window.clearTimeout(timer);
      port.removeEventListener('message', onAnswer);
    };
  }, [port, loads, onSilence, html, css, js, fonts, theme]);

  return (
    <iframe
      ref={frameRef}
      className={className ? `site-frame ${className}` : 'site-frame'}
      title={title}
      sandbox={FRAME_SANDBOX}
      srcDoc={document}
      onLoad={() => setLoads((count) => count + 1)}
      style={fit && { height: `${Math.min(Math.max(height, fit.min), fit.max)}px` }}
    />
  );
}

export default PreviewFrame;
