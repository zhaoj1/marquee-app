import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

export function MovieCarousel({ label, children }: { label: string; children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  const update = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setEdge({
      start: el.scrollLeft <= 1,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
    });
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update, children]);

  const page = (dir: 1 | -1) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth, behavior: 'smooth' });
  };

  const fits = edge.start && edge.end;

  return (
    <div className="car">
      <div className="car-track" ref={track} onScroll={update} role="region" aria-label={label}>
        {children}
      </div>
      {!fits && (
        <>
          <button type="button" className="car-btn prev" aria-label="Previous movies"
            disabled={edge.start} onClick={() => page(-1)}>‹</button>
          <button type="button" className="car-btn next" aria-label="Next movies"
            disabled={edge.end} onClick={() => page(1)}>›</button>
        </>
      )}
    </div>
  );
}
