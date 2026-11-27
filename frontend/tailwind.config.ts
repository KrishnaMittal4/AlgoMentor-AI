import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: {
          primary: '#080b12',
          secondary: '#0a0e17',
          tertiary: '#0d121d',
          card: '#111724',
          hover: '#151b29',
          elevated: '#1a2040',
        },
        border: {
          default: '#1e2637',
          subtle: '#242b3d',
          hover: '#30384b',
          active: '#8e99ff',
        },
        accent: {
          primary: '#7c86f8',
          secondary: '#6875f5',
          soft: '#9da7ff',
          glow: '#aab2ff',
          muted: '#bdc4ff',
        },
        text: {
          primary: '#eef2ff',
          secondary: '#c3c9d7',
          muted: '#8e98ae',
          dim: '#717b91',
        },
        success: '#64d98b',
        warning: '#ffb66f',
        error: '#ff6b6b',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      backgroundImage: {
        'grid-pattern': `linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
                          linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px)`,
        'hero-gradient': 'radial-gradient(circle at 80% -10%, #1c2140 0, transparent 28%)',
        'card-gradient': 'linear-gradient(145deg, #171d35, #0e131e)',
      },
      backgroundSize: {
        'grid': '48px 48px',
      },
      animation: {
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'glow': 'glow 2s ease-in-out infinite alternate',
      },
      keyframes: {
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.6' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        glow: {
          '0%': { boxShadow: '0 0 5px rgba(124, 134, 248, 0.3)' },
          '100%': { boxShadow: '0 0 20px rgba(124, 134, 248, 0.6)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
