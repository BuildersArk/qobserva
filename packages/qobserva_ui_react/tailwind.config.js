/** @type {import('tailwindcss').Config} */
// Colours are defined once per theme in src/index.css.
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Named "dark" since the first version; they now follow the chosen theme.
        dark: {
          bg: token('bg'),
          surface: token('surface'),
          raised: token('raised'),
          border: token('border'),
          text: token('text'),
          'text-muted': token('text-muted'),
        },
        heading: token('heading'),
        primary: {
          DEFAULT: token('primary'),
          dark: token('primary-strong'),
          light: token('primary'),
        },
        success: token('success'),
        warning: token('warning'),
        error: token('error'),
      },
      fontFamily: {
        sans: ['Inter', '"Segoe UI Variable Text"', '"Segoe UI"', '-apple-system', 'BlinkMacSystemFont', 'Roboto', 'sans-serif'],
        mono: ['"Cascadia Code"', '"SF Mono"', 'Consolas', 'Menlo', 'monospace'],
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        pop: 'var(--shadow-pop)',
      },
    },
  },
  plugins: [],
}
