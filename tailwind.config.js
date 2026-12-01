/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 950: '#0B1729', 900: '#142B4A', 800: '#1B3A5E', 700: '#234876', 600: '#2864DC' },
        royal: '#2864DC',
        lightblue: '#EAF2FF',
        mist: '#F3F5F8',
        border: '#E3E8EF',
        textgrey: '#64748B',
        success: '#16865B',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(20,43,74,0.05), 0 4px 12px rgba(20,43,74,0.06)',
        lift: '0 4px 8px rgba(20,43,74,0.06), 0 12px 28px rgba(20,43,74,0.10)',
      },
      keyframes: {
        fadeUp: { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
        pulseDot: { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.35 } },
      },
      animation: {
        fadeUp: 'fadeUp .3s ease both',
        pulseDot: 'pulseDot 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
