import { useEffect, useRef, useState } from 'react';

interface TemplateFrameProps {
  slug: string;
  title: string;
  /** Width the page is laid out at, in CSS pixels. Wider than the box, it is scaled down. */
  width: number;
  height: number;
  /** A picture of the page: not focusable, not announced. */
  decorative?: boolean;
  /** Load the page only when the frame is about to scroll into view. */
  defer?: boolean;
}

/** URL of the template on its own: written by demo/vite/template-pages.ts. */
export function standaloneUrl(slug: string): string {
  return `${import.meta.env.BASE_URL}templates/${slug}/page.html`;
}

/** A template page at a real viewport width, scaled to fit where it is shown. */
function TemplateFrame({
  slug,
  title,
  width,
  height,
  decorative = false,
  defer = false,
}: TemplateFrameProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(0);
  const [near, setNear] = useState(!defer);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() => setAvailable(box.clientWidth));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // `loading="lazy"` starts more than a screen away: on a phone that is during page load.
  useEffect(() => {
    const box = boxRef.current;
    if (!box || near) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setNear(true);
      },
      { rootMargin: '400px' }
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, [near]);

  const scale = available === 0 ? 0 : Math.min(available / width, 1);

  return (
    <div
      ref={boxRef}
      className="site-template-frame"
      // In CSS, so that the box has its height before the script knows the scale
      style={{ aspectRatio: `${width} / ${height}`, maxHeight: height }}
      inert={decorative}
      aria-hidden={decorative}
    >
      {near && scale > 0 && (
        <iframe
          src={standaloneUrl(slug)}
          title={title}
          style={{ width, height, transform: `scale(${scale})` }}
        />
      )}
    </div>
  );
}

export default TemplateFrame;
