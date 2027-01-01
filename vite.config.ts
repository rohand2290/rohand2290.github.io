import { defineConfig } from 'vite';
import { loadingPlugin } from './plugins/loading.ts';
import { resumePlugin } from './plugins/resume.ts';

export default defineConfig({
  // Relative base so the static build works on GitHub Pages project sites as well as at a domain root.
  base: './',
  plugins: [resumePlugin(), loadingPlugin()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 700,
  },
});
