/** @type {import('prettier').Config & import('prettier-plugin-tailwindcss').PluginOptions} */
const config = {
  plugins: ['prettier-plugin-tailwindcss'],
  singleQuote: true,
  endOfLine: 'lf',
  overrides: [
    {
      files: 'apps/driver/**/*.{cjs,mjs,js,jsx,ts,tsx}',
      // The plugin targets Tailwind 4; Expo/NativeWind still uses Tailwind 3.
      options: { plugins: [] },
    },
    {
      files: 'apps/fleet-owner/**/*.{js,jsx,ts,tsx}',
      options: {
        tailwindStylesheet: './apps/fleet-owner/src/assets/index.css',
      },
    },
    {
      files: 'apps/vendor-web/**/*.{js,jsx,ts,tsx}',
      options: { tailwindStylesheet: './apps/vendor-web/src/app/globals.css' },
    },
    {
      files: 'packages/ui/**/*.{js,jsx,ts,tsx}',
      options: { tailwindStylesheet: './apps/vendor-web/src/app/globals.css' },
    },
  ],
};

export default config;
