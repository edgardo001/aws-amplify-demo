import { defineConfig } from 'astro/config';
import amplify from '@aws-amplifygen3/adapter-astro';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter: amplify(),
  vite: {
    plugins: [tailwindcss()],
  },
});
