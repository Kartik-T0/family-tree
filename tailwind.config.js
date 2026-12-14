/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Newsreader"', 'Georgia', 'serif'],
      },
      colors: {
        canvas: {
          DEFAULT: '#FAF9F6',
          subtle: '#F3F1EC',
          border: '#E6E3DC',
        },
        ink: {
          DEFAULT: '#1C1917',
          muted: '#57534E',
          subtle: '#8A857D',
        },
        male: {
          surface: '#60A5FA',
          surfaceHover: '#3B82F6',
          border: '#2563EB',
          borderStrong: '#1D4ED8',
          accent: '#1E40AF',
          badge: '#3B82F6',
          text: '#0F172A',
        },
        female: {
          surface: '#F472B6',
          surfaceHover: '#EC4899',
          border: '#DB2777',
          borderStrong: '#BE185D',
          accent: '#9D174D',
          badge: '#EC4899',
          text: '#500724',
        },
        union: {
          surface: '#F5EEFD',
          border: '#D3B4F7',
          accent: '#8B5CF6',
          deep: '#6D28D9',
        },
      },
      boxShadow: {
        node: '0 2px 10px -2px rgba(28, 25, 23, 0.05), 0 1px 3px -1px rgba(28, 25, 23, 0.04)',
        nodeHover: '0 10px 24px -6px rgba(28, 25, 23, 0.09), 0 2px 6px -1px rgba(28, 25, 23, 0.05)',
        floating: '0 12px 32px -8px rgba(28, 25, 23, 0.12), 0 2px 6px -1px rgba(28, 25, 23, 0.05)',
      },
    },
  },
  plugins: [],
};
