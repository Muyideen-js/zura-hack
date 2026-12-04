'use client';

import { Fragment, useRef } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';

const EASE = [0.2, 0.7, 0.2, 1];

// `now` animates on mount (above-the-fold content) instead of waiting to scroll into view.
export function Reveal({ as = 'div', delay = 0, y = 28, now = false, className, children, ...rest }) {
  const reduce = useReducedMotion();
  const Comp = motion[as];
  const trigger = now ? { animate: { opacity: 1, y: 0 } } : { whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '0px 0px -8% 0px' } };
  return (
    <Comp
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      {...trigger}
      transition={{ duration: 0.9, ease: EASE, delay }}
      {...rest}
    >
      {children}
    </Comp>
  );
}

// Splits "Two ways in. *Same bar.*" into masked words; *text* renders in the italic serif.
export function Words({ text, as = 'h2', className = '', delay = 0, stagger = 0.045, id, now = false }) {
  const reduce = useReducedMotion();
  const Comp = motion[as];
  const plain = text.replace(/\*/g, '');
  let italic = false;
  const words = [];
  text.split(/(\*)/).forEach((chunk) => {
    if (chunk === '*') { italic = !italic; return; }
    chunk.split(/\s+/).filter(Boolean).forEach((w) => words.push({ w, italic }));
  });
  return (
    <Comp
      id={id}
      className={`words ${className}`}
      aria-label={plain}
      initial={reduce ? false : 'hidden'}
      {...(now ? { animate: 'show' } : { whileInView: 'show', viewport: { once: true, margin: '0px 0px -10% 0px' } })}
      transition={{ staggerChildren: stagger, delayChildren: delay }}
    >
      {words.map(({ w, italic: it }, i) => (
        <Fragment key={i}>
          <span className="word-mask" aria-hidden="true">
            <motion.span
              className={it ? 'word serif' : 'word'}
              variants={{ hidden: { y: '110%' }, show: { y: '0%' } }}
              transition={{ duration: 0.9, ease: EASE }}
            >
              {w}
            </motion.span>
          </span>
          {i < words.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </Comp>
  );
}

export function Magnetic({ children, strength = 0.35, className = '' }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 18 });
  const sy = useSpring(y, { stiffness: 220, damping: 18 });
  function move(e) {
    if (reduce) return;
    const r = ref.current.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  }
  function leave() { x.set(0); y.set(0); }
  return (
    <motion.span ref={ref} className={`magnetic ${className}`} style={{ x: sx, y: sy }} onPointerMove={move} onPointerLeave={leave}>
      {children}
    </motion.span>
  );
}

export function SectionHead({ index, kicker, title, lede, id, align = 'split' }) {
  return (
    <header className={`shead shead-${align}`}>
      <Reveal className="shead-meta mono">
        {index && <span className="shead-index">[{index}]</span>}
        <span>{kicker}</span>
      </Reveal>
      <Words text={title} id={id} className="shead-title" />
      {lede && <Reveal as="p" className="shead-lede" delay={0.15}>{lede}</Reveal>}
    </header>
  );
}

export function Marquee({ items, reverse = false, className = '', speed = 40 }) {
  return (
    <div className={`marquee ${className}`} aria-hidden="true">
      <div className={`marquee-track${reverse ? ' rev' : ''}`} style={{ '--speed': `${speed}s` }}>
        {[0, 1].map((k) => (
          <div className="marquee-group" key={k}>
            {items.map((it, i) => <span key={i}>{it}</span>)}
          </div>
        ))}
      </div>
    </div>
  );
}
