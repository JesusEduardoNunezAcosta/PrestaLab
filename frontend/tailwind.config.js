/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          '"Helvetica Neue"',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },
      colors: {
        apple: {
          bg: '#f5f5f7',
          card: '#ffffff',
          darkBg: '#000000',
          darkCard: '#1c1c1e',
          accent: '#0071e3',
          accentHover: '#0077ed',
          text: '#1d1d1f',
          subtext: '#86868b',
          border: 'rgba(0, 0, 0, 0.1)',
        }
      },
      boxShadow: {
        'apple-card': '0 4px 20px 0 rgba(0, 0, 0, 0.05)',
        'apple-hover': '0 12px 30px 0 rgba(0, 0, 0, 0.09)',
        'apple-glass': '0 8px 32px 0 rgba(0, 0, 0, 0.08)',
      }
    },
  },
  plugins: [],
}
