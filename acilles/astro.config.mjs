// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// Domain from the Group Hub setup (acilles.org). Confirm with Mr Jesse before launch.
export default defineConfig({
  site: 'https://www.acilles.org',
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
