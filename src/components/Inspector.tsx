import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { PRINCIPLES, type PrincipleKey } from '../data/principles';
import { setInspect, useInspect } from '../lib/inspect';
import { useTopLayer } from './ui';

interface Spot {
  key: PrincipleKey;
  note: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Sits above the page header (a message, the header itself, a dialog), so it is not cut off by it. */
  above: boolean;
}

const nameOf = Object.fromEntries(PRINCIPLES.map((p) => [p.key, p.name])) as Record<PrincipleKey, string>;

function scan(layer: HTMLElement): Spot[] {
  const root = layer === document.body ? document : layer;
  return [...root.querySelectorAll<HTMLElement>('[data-dp]')].flatMap((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return [];
    const above = Boolean(el.closest('.topbar, .toasts, dialog'));
    return [{ key: el.dataset.dp as PrincipleKey, note: el.dataset.dpNote ?? '', x: r.x, y: r.y, w: r.width, h: r.height, above }];
  });
}

/**
 * Draws a labelled ring around every element that proves a design principle.
 * It measures the real page, so labels stay correct after scrolling, resizing or changing language.
 */
export function Inspector() {
  const [spots, setSpots] = useState<Spot[]>([]);
  const { only } = useInspect();
  const [panel, setPanel] = useState(true);
  const layer = useTopLayer();

  useEffect(() => {
    let frame = 0;
    let before = '';
    const look = () => {
      const next = scan(layer);
      const print = JSON.stringify(next);
      if (print !== before) {
        before = print;
        setSpots(next);
      }
    };
    const soon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(look);
    };
    look();
    const timer = window.setInterval(look, 400);
    window.addEventListener('scroll', soon, true);
    window.addEventListener('resize', soon);
    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(timer);
      window.removeEventListener('scroll', soon, true);
      window.removeEventListener('resize', soon);
    };
  }, [layer]);

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h' && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) setPanel((p) => !p);
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, []);

  const counts = useMemo(() => {
    const n = new Map<PrincipleKey, number>();
    for (const s of spots) n.set(s.key, (n.get(s.key) ?? 0) + 1);
    return n;
  }, [spots]);
  const active = only && counts.has(only) ? only : null;
  const shown = spots.filter((s) => !active || s.key === active);
  const notes = [...new Set(shown.map((s) => s.note))];

  const jump = (key: PrincipleKey) => {
    setInspect({ only: only === key ? null : key });
    const root = layer === document.body ? document : layer;
    const el = root.querySelector(`[data-dp="${key}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    // Something taller than the screen is shown from its top edge, below the header and with room for the label.
    if (layer === document.body && r.height > window.innerHeight * 0.6)
      window.scrollTo({ top: r.top + window.scrollY - 130, behavior: 'smooth' });
    else el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const header = layer === document.body ? (document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0) : 0;

  return createPortal(
    <div className="inspector">
      {shown.map((s, i) => {
        const roof = s.above ? 0 : header;
        if (s.y + s.h < roof) return null;
        // Wide elements carry the label on the right, where it does not cover a heading.
        const right = s.w > 300;
        const top = Math.max(s.y - 4, roof + 30);
        const edge = right ? s.x + s.w + 5 : Math.max(4, s.x - 5);
        const clash = shown
          .slice(0, i)
          .filter(
            (o) =>
              o.w > 300 === right &&
              Math.abs(Math.max(o.y - 4, roof + 30) - top) < 26 &&
              Math.abs(o.x + (right ? o.w : 0) - s.x - (right ? s.w : 0)) < 150,
          ).length;
        return (
          <div key={i} aria-hidden style={{ position: 'absolute', inset: 0, clipPath: `inset(${roof}px 0 0 0)` }}>
            <div className="ring" style={{ left: s.x - 5, top: s.y - 5, width: s.w + 10, height: s.h + 10 }} />
            <span className={`tag ${right ? 'right' : ''}`} style={{ left: edge + clash * (right ? -150 : 150), top }}>
              {nameOf[s.key]}
            </span>
          </div>
        );
      })}

      {panel && (
        <section className="panel" aria-label="Design principles on this page">
          <h2>Design principles on this page</h2>
          <ul>
            {PRINCIPLES.map((p) => (
              <li key={p.key}>
                <button type="button" aria-pressed={active === p.key} disabled={!counts.has(p.key)} onClick={() => jump(p.key)}>
                  <span>{p.name}</span>
                  <span className="num">{counts.get(p.key) ?? 0}</span>
                </button>
              </li>
            ))}
          </ul>
          {active && (
            <div className="notes">
              {notes.map((n) => (
                <span key={n}>{n}</span>
              ))}
            </div>
          )}
          <p>
            Press one to show only its labels. For a clean picture, hide this box and press Windows + Shift + S. Press H to bring it back.
          </p>
          <div className="tools">
            <button type="button" onClick={() => setPanel(false)}>
              Hide this box
            </button>
            <button type="button" onClick={() => setInspect({ on: false, only: null })}>
              Turn off
            </button>
          </div>
        </section>
      )}
    </div>,
    layer,
  );
}
