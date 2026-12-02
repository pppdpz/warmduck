/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        warm: {
          bg: "#FCF9F5",
          canvas: "#F8F4EE",
          card: "#FFFFFF",
          border: "#F0E7DC",
          primary: "#E89872",
          primaryHover: "#DF8A62",
          accentText: "#C2724E",
          highlight: "#FFF1E6",
          ink: "#3D342E",
          muted: "#8E7F74",
        },
      },
    },
  },
  plugins: [],
};
