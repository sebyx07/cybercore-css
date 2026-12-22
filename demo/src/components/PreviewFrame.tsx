import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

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

/** A live preview in its own sandboxed document. Markup and CSS swap in without a reload. */
function PreviewFrame(props: PreviewFrameProps) {
  const { stylesheet, js, html } = props;
  // A script can leave listeners and timers behind, so each version gets a fresh frame.
  return <Frame key={js ? `${stylesheet}\n${js}\n${html}` : stylesheet} {...props} />;
}

function Frame({
  title,
  stylesheet,
  className,
  fit,
  onError,
  html,
  css,
  js,
  fonts,
  theme,
}: PreviewFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [port, setPort] = useState<MessagePort | null>(null);
  const [height, setHeight] = useState(0);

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

  useEffect(() => {
    const content: PreviewContent = { html, css, js, fonts, theme };
    port?.postMessage(content);
  }, [port, html, css, js, fonts, theme]);

  return (
    <iframe
      ref={frameRef}
      className={className ? `site-frame ${className}` : 'site-frame'}
      title={title}
      sandbox={FRAME_SANDBOX}
      srcDoc={document}
      style={fit && { height: `${Math.min(Math.max(height, fit.min), fit.max)}px` }}
    />
  );
}

export default PreviewFrame;
