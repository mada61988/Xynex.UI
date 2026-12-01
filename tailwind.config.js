/**
 * SYNCORA - Tailwind CSS Configuration
 * Official Brand Identity & Executive 3D Design System
 * Palette strictly restricted to:
 * - Signature Orange: #FF6B1A (Hover: #E55A0E, Dark: #C94E0A, Glow: rgba(255, 107, 26, 0.28))
 * - Deep Canvas: #0E1015
 * - Charcoal (Surfaces & Cards): #1A1D24
 * - Elevated Surface (Hover, Modals, Inputs): #222630
 * - Silver (Neutral accents, dividers, cards): #E8EBF0
 * - White (Clarity, primary text): #FFFFFF
 * - Slate (Secondary labels, metadata, disabled): #737D8D
 * Typography: Inter (dashboard UI, tables, chats, forms), Sora (headings, KPI metrics, brand wordmark)
 */
const config = {
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        heading: ['Sora', 'sans-serif'],
        display: ['Sora', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        // Direct brand tokens
        canvas: '#0E1015',
        charcoal: '#1A1D24',
        surface: '#222630',
        surfaceHover: '#2A2E3B',
        silver: '#E8EBF0',
        slate: '#737D8D',
        borderDark: '#222630',
        borderLight: '#2A2E3B',
        dockBg: '#1A1D24',
        dockBorder: '#222630',
        dockHover: '#2A2E3B',

        syncora: {
          orange: '#FF6B1A',
          orangeHover: '#E55A0E',
          orangeDark: '#C94E0A',
          canvas: '#0E1015',
          charcoal: '#1A1D24',
          surface: '#222630',
          surfaceHover: '#2A2E3B',
          silver: '#E8EBF0',
          white: '#FFFFFF',
          slate: '#737D8D',
        },

        // Strict brand identity mapping for default palettes
        orange: {
          50: '#FFF2EB',
          100: '#FFE2D1',
          200: '#FFC2A3',
          300: '#FFA075',
          400: '#FF853E',
          500: '#FF6B1A', // Syncora Signature Orange
          600: '#E55A0E', // Syncora Orange Hover
          700: '#C94E0A', // Syncora Orange Dark
          800: '#9E3B06',
          900: '#752A03',
          950: '#4A1901',
          DEFAULT: '#FF6B1A'
        },

        zinc: {
          50: '#FFFFFF',   // Syncora White
          100: '#F4F5F7',
          200: '#E8EBF0',  // Syncora Silver
          300: '#C8CED8',
          400: '#A4ACB9',  // Light Slate / Muted Silver
          500: '#737D8D',  // Syncora Slate
          600: '#4A5260',
          700: '#2A2E3B',  // Elevated Border / Hover
          800: '#222630',  // Syncora Elevated Surface
          850: '#1D212A',
          900: '#1A1D24',  // Syncora Charcoal
          950: '#0E1015',  // Syncora Deep Canvas
          DEFAULT: '#1A1D24'
        },

        gray: {
          50: '#FFFFFF',
          100: '#F4F5F7',
          200: '#E8EBF0',
          300: '#C8CED8',
          400: '#A4ACB9',
          500: '#737D8D',
          600: '#4A5260',
          700: '#2A2E3B',
          800: '#222630',
          900: '#1A1D24',
          950: '#0E1015',
          DEFAULT: '#1A1D24'
        },

        // Backward-compatible alias
        xynex: {
          bg: '#0E1015',
          card: '#1A1D24',
          orange: '#FF6B1A',
          orangeLight: '#FF853E',
          orangeDark: '#E55A0E',
        }
      },
      boxShadow: {
        'orange-glow': '0 0 32px -6px rgba(255, 107, 26, 0.28)',
        'orange-glow-sm': '0 0 18px -4px rgba(255, 107, 26, 0.22)',
        'elevation-1': '0 4px 12px -2px rgba(0, 0, 0, 0.5), 0 2px 4px -1px rgba(0, 0, 0, 0.4)',
        'elevation-2': '0 12px 28px -4px rgba(0, 0, 0, 0.65), 0 4px 10px -2px rgba(0, 0, 0, 0.5)',
        'elevation-3': '0 24px 48px -8px rgba(0, 0, 0, 0.8), 0 8px 16px -4px rgba(0, 0, 0, 0.6)',
      }
    }
  }
};

// Expose configuration for Tailwind Play CDN
if (typeof window !== 'undefined') {
  window.tailwind = window.tailwind || {};
  window.tailwind.config = config;
}

// Support Node.js / PostCSS toolchains
if (typeof module !== 'undefined' && module.exports) {
  module.exports = config;
}
