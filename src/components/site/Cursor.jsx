'use client';

import { useEffect, useRef } from 'react';

// A soft signal-coloured glow that drifts after the pointer and tightens over links and buttons.
// Fine pointers only; the native cursor is untouched.
export default function Cursor() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    const fine = window.matchMedia('(pointer: fine)').matches;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!el || !fine || reduce) return undefined;
    const pos = { x: -600, y: -600 };
    const cur = { x: -600, y: -600 };
    let raf = 0;
    function move(e) {
      pos.x = e.clientX;
      pos.y = e.clientY;
      el.classList.add('live');
      const hit = e.target.closest && e.target.closest('a, button, input, select, textarea, label, [data-cursor]');
      el.classList.toggle('on', !!hit);
    }
    function leave() { el.classList.remove('live'); }
    function loop() {
      cur.x += (pos.x - cur.x) * 0.12;
      cur.y += (pos.y - cur.y) * 0.12;
      el.style.transform = `translate3d(${cur.x}px, ${cur.y}px, 0)`;
      raf = requestAnimationFrame(loop);
    }
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    loop();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, []);

  return <div className="glow" ref={ref} aria-hidden="true" />;
}
