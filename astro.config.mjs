// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// Publicado en GitHub Pages: https://jkenyhy.github.io/diagnostico-anemia-qml/
export default defineConfig({
  site: 'https://jkenyhy.github.io',
  base: '/diagnostico-anemia-qml',
  integrations: [react()],
});
