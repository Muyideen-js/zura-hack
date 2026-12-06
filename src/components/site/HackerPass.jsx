'use client';

import { useMemo } from 'react';
import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export default function HackerPass({ data, stamped }) {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], [10, -10]), { stiffness: 160, damping: 18 });
  const ry = useSpring(useTransform(mx, [0, 1], [-14, 14]), { stiffness: 160, damping: 18 });
  const gx = useTransform(mx, [0, 1], [0, 100]);
  const gy = useTransform(my, [0, 1], [0, 100]);
  const sheen = useMotionTemplate`radial-gradient(circle at ${gx}% ${gy}%, rgba(255,255,255,.55), transparent 45%)`;

  const seed = hash(`${data.name}|${data.email}`);
  const number = `ZH-26-${String(seed % 10000).padStart(4, '0')}`;
  const bars = useMemo(() => Array.from({ length: 42 }, (_, i) => ((seed >> (i % 31)) & 3) + 1), [seed]);

  function move(e) {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width);
    my.set((e.clientY - r.top) / r.height);
  }
  function leave() { mx.set(0.5); my.set(0.5); }

  return (
    <div className="pass-stage" onPointerMove={move} onPointerLeave={leave}>
      <motion.div className={`pass${stamped ? ' stamped' : ''}`} style={reduce ? undefined : { rotateX: rx, rotateY: ry }}>
        <motion.span className="pass-sheen" style={{ backgroundImage: sheen }} aria-hidden="true" />
        <div className="pass-top mono">
          <span>{data.event || 'Zura Hack / 2026'}</span>
          <span>Hacker pass</span>
        </div>
        <div className="pass-format mono">{data.format}</div>
        <p className="pass-name">{data.name || 'Your name'}</p>
        <p className="pass-role">{data.handle ? `@${data.handle} · ` : ''}{data.role || 'Your craft'}</p>
        <dl className="pass-grid mono">
          <div><dt>Level</dt><dd>{data.level}</dd></div>
          <div><dt>Team</dt><dd>{(data.team || '—').replace('Yes, I have a team', 'Has a team').replace('Looking for a team', 'Looking').replace('Prefer to build solo', 'Solo')}</dd></div>
          <div><dt>Skills</dt><dd>{data.skills || '—'}</dd></div>
          <div><dt>No.</dt><dd>{number}</dd></div>
        </dl>
        <div className="pass-cut" aria-hidden="true"></div>
        <div className="pass-foot">
          <div className="barcode" aria-hidden="true">{bars.map((w, i) => <i key={i} style={{ width: w }}></i>)}</div>
          <span className="pass-z" aria-hidden="true">&#8599;</span>
        </div>
        <AnimatePresence>
          {stamped && (
            <motion.div className="stamp mono" initial={{ scale: 2.4, opacity: 0, rotate: -30 }} animate={{ scale: 1, opacity: 1, rotate: -14 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}>
              {stamped === 'sent' ? "You're in" : 'Almost there'}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}


export function Choice({ name, options, value, onChange, cols = 3 }) {
  return (
    <div className={`cards cards-${cols}`} role="radiogroup" aria-label={name}>
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.v;
        const d = typeof o === 'string' ? null : o.d;
        return (
          <label key={v} className={`card-opt${value === v ? ' on' : ''}`}>
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
            <span className="card-v">{v}</span>
            {d && <span className="card-d">{d}</span>}
          </label>
        );
      })}
    </div>
  );
}

