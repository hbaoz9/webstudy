import colors from 'tailwindcss/colors.js';

const themeColor = (name) => `rgb(var(--ws-${name}) / <alpha-value>)`;
const colorScale = (name, shades) => Object.fromEntries(
  Object.keys(shades).map((shade) => [shade, themeColor(`${name}-${shade}`)]),
);

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-ui)'],
      },
      colors: {
        ink: themeColor('ink'),
        primary: { ...colorScale('primary', colors.teal), DEFAULT: themeColor('primary-700') },
        // Existing emerald utilities are a compatibility alias for the brand color.
        emerald: { ...colorScale('primary', colors.teal), DEFAULT: themeColor('primary-700') },
        success: { ...colorScale('success', colors.emerald), DEFAULT: themeColor('success-700') },
        'brand-secondary': themeColor('brand-secondary'),
        accent: themeColor('accent'),
        amber: { ...colorScale('amber', colors.amber), DEFAULT: themeColor('accent') },
        blue: { ...colors.blue, 600: themeColor('brand-secondary') },
        canvas: themeColor('canvas'),
        surface: themeColor('surface'),
        line: themeColor('line'),
        border: themeColor('border'),
        secondary: themeColor('secondary'),
        muted: themeColor('muted'),
        slate: colorScale('slate', colors.slate),
      },
      borderRadius: {
        lg: 'var(--ws-radius-lg)',
        xl: 'var(--ws-radius-xl)',
        '2xl': 'var(--ws-radius-2xl)',
        '3xl': 'var(--ws-radius-3xl)',
      },
      boxShadow: {
        card: 'var(--ws-shadow-card)',
      },
    },
  },
  plugins: [],
};
