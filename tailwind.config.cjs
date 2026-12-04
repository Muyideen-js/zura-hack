/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,ts,jsx,tsx,mdx}', './src/**/*.{js,ts,jsx,tsx,mdx}'],
  // The site's hand-written CSS in src/styles.css owns the base styles, so Tailwind's reset stays off.
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        background: 'var(--bg)',
        foreground: 'var(--fg)',
        surface: 'var(--surface)',
        muted: 'var(--muted)',
        faint: 'var(--faint)',
        line: 'var(--line)',
        input: 'var(--line-strong)',
        primary: { DEFAULT: 'var(--fg)', foreground: 'var(--bg)' },
        accent: { DEFAULT: 'var(--surface-2)', foreground: 'var(--fg)' },
      },
      fontFamily: { sans: 'var(--sans)', serif: 'var(--serif)' },
    },
  },
  plugins: [],
};
