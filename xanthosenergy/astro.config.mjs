// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// TODO: confirm the final domain with Mr Jesse before launch.
export default defineConfig({
  site: 'https://www.xanthosenergy.org',
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
