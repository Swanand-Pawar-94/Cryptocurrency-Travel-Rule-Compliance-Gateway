/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: { fontFamily: { sans: ['DM Sans', 'sans-serif'], display: ['Space Grotesk', 'sans-serif'], mono: ['DM Mono', 'monospace'] }, colors: { ink: '#08111e', panel: '#0d1929', line: '#1b2b3e', cyan: '#5ee7f5' } } },
  plugins: [],
}
