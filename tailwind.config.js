export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: 'var(--paper)',
        surface: 'var(--surface)',
        card: 'var(--card)',
        sunk: 'var(--sunk)',

        ink: 'var(--ink)',
        'ink-surface': 'var(--ink-surface)',
        'ink-inverse': 'var(--ink-inverse)',
        muted: 'var(--muted)',
        faint: 'var(--faint)',
        dim: 'var(--dim)',

        line: 'var(--line)',
        'line-soft': 'var(--line-soft)',
        'line-hair': 'var(--line-hair)',
        chip: 'var(--chip)',
        'chip-border': 'var(--chip-border)',

        accent: 'var(--accent)',
        'accent-hover': 'var(--accent-hover)',
        'accent-wash': 'var(--accent-wash)',
        'accent-border': 'var(--accent-border)',

        alert: 'var(--alert)',
        'alert-wash': 'var(--alert-wash)',
        'alert-soft': 'var(--alert-soft)',
        'alert-border': 'var(--alert-border)',
      },
      fontFamily: {
        sans: ['"Helvetica Neue"', 'Helvetica', '-apple-system', 'BlinkMacSystemFont', 'Arial', 'sans-serif'],
        mono: ['ui-monospace', 'Menlo', 'monospace'],
      },
      borderRadius: {
        card: '12px',
        ctl: '8px',
      },
      fontSize: {
        eyebrow: ['11px', { lineHeight: '1.3', letterSpacing: '0.09em' }],
      },
    },
  },
  plugins: [],
}
