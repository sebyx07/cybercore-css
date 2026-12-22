import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { DEFAULT_THEME, useTheme } from '../lib/theme';
import { FRAME_SANDBOX, parseFrameMessage, previewDocument } from '../lib/preview-document';
import { FONTS_HREF } from '../site';

import type { PreviewContent } from '../lib/preview-document';

interface PreviewFrameProps extends Omit<PreviewContent, 'theme'> {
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
function PreviewFrame({ js, ...props }: PreviewFrameProps) {
  // A script can leave listeners and timers behind, so each version gets a fresh frame.
  return <Frame key={js ? `${js}\n${props.html}` : 'static'} js={js} {...props} />;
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
}: PreviewFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const readyRef = useRef(false);
  const [height, setHeight] = useState(0);
  const [siteTheme] = useTheme();

  const document = useMemo(
    () => previewDocument(stylesheet, FONTS_HREF, window.location.origin),
    [stylesheet]
  );

  const send = useCallback(() => {
    const theme = siteTheme === DEFAULT_THEME ? undefined : siteTheme;
    const content: PreviewContent = { html, css, js, fonts, theme };
    // The frame's origin is opaque, so there is no origin to name. Nothing here is secret.
    frameRef.current?.contentWindow?.postMessage(content, '*');
  }, [html, css, js, fonts, siteTheme]);

  useEffect(() => {
    const onMessage = (event: MessageEvent<unknown>) => {
      if (event.source !== frameRef.current?.contentWindow) return;
      const message = parseFrameMessage(event.data);
      if (message?.type === 'ready') {
        readyRef.current = true;
        send();
      } else if (message?.type === 'size') {
        setHeight(message.height);
      } else if (message?.type === 'error') {
        onError?.(message.message);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [send, onError]);

  useEffect(() => {
    if (readyRef.current) send();
  }, [send]);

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
