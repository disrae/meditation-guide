/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        ink: '#0a0b0f',
        'ink-elevated': '#14161c',
        stone: '#c4b5a0',
        'stone-muted': '#8a7f72',
        accent: '#b8956b',
      },
    },
  },
  plugins: [],
};
