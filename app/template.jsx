'use client';

import { motion, useReducedMotion } from 'framer-motion';

// Re-mounts on every navigation: a curtain lifts off the new page.
export default function Template({ children }) {
  const reduce = useReducedMotion();
  return (
    <>
      {!reduce && (
        <motion.div
          className="curtain"
          aria-hidden="true"
          initial={{ clipPath: 'inset(0 0 0% 0)' }}
          animate={{ clipPath: 'inset(0 0 100% 0)' }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1], delay: 0.15 }}
        />
      )}
      <motion.div initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: 0.35 }}>
        {children}
      </motion.div>
    </>
  );
}
