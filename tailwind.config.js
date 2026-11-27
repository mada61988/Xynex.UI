/**
 * Xynex AI - Tailwind CSS Configuration
 * Configured for dark-mode executive SaaS design system.
 */
const config = {
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        canvas: '#09090b',
        borderDark: '#27272a',
        borderLight: '#27272a',
        dockBg: '#121215',
        dockBorder: '#27272a',
        dockHover: '#202024',
        xynex: {
          bg: '#09090b',
          card: '#111114',
          orange: '#f97316',
          orangeLight: '#fb923c',
          orangeDark: '#ea580c',
        }
      },
      boxShadow: {
        'orange-glow': '0 0 32px -6px rgba(249, 115, 22, 0.55)',
        'orange-glow-sm': '0 0 18px -4px rgba(249, 115, 22, 0.4)',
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
