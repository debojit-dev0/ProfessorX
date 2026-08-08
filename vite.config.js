import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Local dev: Vite serves the frontend on :3000 and proxies /api/* straight
// through to the Express server (server/index.js) on :8787, so the browser
// only ever talks to one origin — same as in production, where Netlify's
// /api/* redirect (see netlify.toml) points at the deployed functions.
export default defineConfig({
  plugins: [react()],
  root: '.',
  build: {
    outDir: 'dist',
    emptyOutDir: true
  },
  server: {
    port: 3000,
    open: true,
    proxy: {
      '/api': {
        target: `http://localhost:${process.env.PORT || 8787}`,
        changeOrigin: true
      }
    }
  }
});
