/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        vanilla: {
          50: "#FFFDF7",
          100: "#FFF9E8",
          200: "#FFF3D1",
          300: "#FFEAB0",
          400: "#FFDF8A",
          500: "#F5D06B",
        },
        peach: {
          50: "#FFF7F2",
          100: "#FFEDE0",
          200: "#FFDBC2",
          300: "#FFC49E",
          400: "#FFAD7A",
          500: "#FF9656",
          600: "#E87D3E",
        },
        sage: {
          50: "#F4F8F4",
          100: "#E8F0E8",
          200: "#D0E1D0",
          300: "#A8C5A8",
          400: "#7DAA7D",
          500: "#5C8F5C",
          600: "#467046",
        },
        kitchen: {
          brown: "#8B6F47",
          darkBrown: "#5C4A32",
          cream: "#FFF8F0",
          warmGray: "#9E9186",
          text: "#3D2E1F",
          textLight: "#6B5B4D",
        },
      },
      fontFamily: {
        display: ["'Rubik'", "sans-serif"],
        body: ["'Heebo'", "sans-serif"],
      },
    },
  },
  plugins: [],
};
