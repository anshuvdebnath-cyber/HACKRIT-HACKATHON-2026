/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        obsidian: '#050608',
        panel: '#0c100f',
        card: '#111615',
        line: 'rgba(255, 255, 255, 0.09)',
        ink: '#f4f7f6',
        'ink-muted': '#93a09c',
        emeraldGlow: '#22c55e',
        tealGlow: '#2dd4bf',
        amberGlow: '#f59e0b',
        redGlow: '#ef4444',
      },
      fontFamily: {
        sans: ['Inter', '"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        heading: ['"Plus Jakarta Sans"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      keyframes: {
        'fade-in-up': {
          '0%': { opacity: '0', transform: 'translate3d(0, 12px, 0)' },
          '100%': { opacity: '1', transform: 'translate3d(0, 0, 0)' },
        },
        'slide-in-right': {
          '0%': { opacity: '0', transform: 'translate3d(28px, 0, 0)' },
          '100%': { opacity: '1', transform: 'translate3d(0, 0, 0)' },
        },
        'slide-in-left': {
          '0%': { opacity: '0', transform: 'translate3d(-28px, 0, 0)' },
          '100%': { opacity: '1', transform: 'translate3d(0, 0, 0)' },
        },
      },
      animation: {
        'fade-in-up': 'fade-in-up 0.38s cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-right': 'slide-in-right 0.38s cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-left': 'slide-in-left 0.38s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
};
