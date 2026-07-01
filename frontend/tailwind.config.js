/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: '#36B37E',
        warning: '#FF8C38',
        danger: '#F53F3F',
        income: '#00B42A',
        expense: '#1D2129',
        'bg-dark': '#121212',
      },
      borderRadius: {
        card: '12px',
        btn: '8px',
      },
      boxShadow: {
        card: '0 2px 12px rgba(0, 0, 0, 0.06)',
        'card-dark': '0 2px 12px rgba(0, 0, 0, 0.3)',
      },
    },
  },
  plugins: [],
};
