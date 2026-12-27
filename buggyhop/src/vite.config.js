import { defineConfig } from 'vite';

// npm run build: into ../play, which GitHub Pages serves at /buggyhop/play/.
// npm run build:playgama: into ../playgama, the folder to zip for Playgama. It adds the Bridge as
// the first script in <head>, its config file and the recorded sounds (playgama-public/).
const BRIDGE = 'https://bridge.playgama.com/v2/stable/playgama-bridge.js';

export default defineConfig(({ mode }) => {
  const playgama = mode === 'playgama';
  return {
    base: './',
    publicDir: playgama ? 'playgama-public' : false,
    plugins: playgama ? [{
      name: 'playgama-bridge',
      transformIndexHtml: (html) => html.replace(/<head>\s*/, `<head>\n<script src="${BRIDGE}"></script>\n<meta name="robots" content="noindex">\n`),
    }] : [],
    build: {
      outDir: playgama ? '../playgama' : '../play',
      emptyOutDir: true,
      target: 'es2022',
      assetsInlineLimit: 0,
      chunkSizeWarningLimit: 900,
    },
  };
});
