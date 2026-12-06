'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { NAV } from './nav.js';
import { useParticipant } from '../../hooks/useParticipant.js';


export default function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { loading, user } = useParticipant();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    document.documentElement.classList.toggle('menu-open', open);
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <header className={`hdr${scrolled ? ' hdr-scrolled' : ''}${open ? ' hdr-open' : ''}`}>
        <div className="shell hdr-row">
          <Link href="/" className="brand" aria-label="Zura Hack home">
            <span className="brand-word">Zura Hack</span>
          </Link>
          <nav className="hdr-nav mono" aria-label="Main">
            {NAV.slice(1, 4).map((n) => (
              <Link key={n.href} href={n.href} aria-current={pathname === n.href ? 'page' : undefined}>{n.label}</Link>
            ))}
          </nav>
          <div className="hdr-actions">
            {!loading && user
              ? <Link href="/dashboard" className="btn btn-signal btn-sm">Dashboard</Link>
              : (
                <>
                  <Link href="/signin" className="hdr-signin mono">Sign in</Link>
                  <Link href="/auth" className="btn btn-signal btn-sm">Sign up</Link>
                </>
              )}
            <button type="button" className="menu-btn mono" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen((o) => !o)}>
              <span className="menu-lines" aria-hidden="true"><i></i><i></i></span>
              {open ? 'Close' : 'Menu'}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="site-menu"
            className="menu"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            initial={{ clipPath: 'circle(0% at calc(100% - 60px) 36px)' }}
            animate={{ clipPath: 'circle(150% at calc(100% - 60px) 36px)' }}
            exit={{ clipPath: 'circle(0% at calc(100% - 60px) 36px)' }}
            transition={{ duration: 0.75, ease: [0.76, 0, 0.24, 1] }}
          >
            <div className="shell menu-inner">
              <nav aria-label="Site">
                <ol className="menu-list">
                  {NAV.map((n, i) => (
                    <motion.li
                      key={n.href}
                      initial={{ y: 60, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 0.25 + i * 0.06, duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
                    >
                      <Link href={n.href} aria-current={pathname === n.href ? 'page' : undefined}>
                        <span className="mono">0{i + 1}</span>
                        <span className="menu-label">{n.label}</span>
                      </Link>
                    </motion.li>
                  ))}
                </ol>
              </nav>
              <motion.div className="menu-side mono" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>
                <p>In-person + online hackathons for developers, designers and founders.</p>
                {!loading && !user && <Link href="/signin">Sign in to your account &rarr;</Link>}
                <a href="mailto:hack@zura.com.ng">hack@zura.com.ng</a>
                <a href="https://x.com/zura_hack" target="_blank" rel="noopener">X / @zura_hack</a>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
