import { defineConfig } from 'vite';

// Builds into ../play, which GitHub Pages serves at /buggyhop/play/.
export default defineConfig({
  base: './',
  build: {
    outDir: '../play',
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
  },
});
