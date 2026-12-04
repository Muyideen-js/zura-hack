'use client';

import { useState } from 'react';

export default function EmailCopy({ email, subject, big = false }) {
  const [label, setLabel] = useState('Copy');
  function copy() {
    const reset = () => setTimeout(() => setLabel('Copy'), 1600);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(email).then(() => { setLabel('Copied'); reset(); }, () => { setLabel('Select it'); reset(); });
    } else {
      setLabel('Select it');
      reset();
    }
  }
  const href = `mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;
  return (
    <div className={`email${big ? ' email-big' : ''}`}>
      <a href={href} data-cursor="Email">{email}</a>
      <button type="button" className="chip-btn mono" onClick={copy} aria-live="polite">{label}</button>
    </div>
  );
}
