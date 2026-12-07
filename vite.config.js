import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { handleGate } from './api/_gate.js';

/** En développement, sert /api/gate/* comme la fonction Vercel (identifiants lus dans .env.local). */
const gateDevServer = (env) => ({
  name: 'gate-dev-server',
  configureServer(server) {
    server.middlewares.use('/api/gate/', async (req, res) => {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      let body = {};
      try { body = raw ? JSON.parse(raw) : {}; } catch { /* corps invalide */ }
      const action = req.url.replace(/^\//, '').split('?')[0];
      const out = await handleGate(action, { method: req.method, headers: req.headers, body }, env);
      res.statusCode = out.status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(out.body));
    });
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
  plugins: [react(), gateDevServer(env)],
  // URL du backend : vide = même domaine (/api). Évite "undefined/api" quand la variable n'est pas définie.
  define: {
    'import.meta.env.VITE_BACKEND_URL': JSON.stringify(env.VITE_BACKEND_URL || ''),
  },
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  // Les anciens fichiers .js contiennent parfois du JSX
  esbuild: { loader: 'jsx', include: /src\/.*\.jsx?$/, exclude: [] },
  optimizeDeps: { esbuildOptions: { loader: { '.js': 'jsx' } } },
  server: {
    port: 3000,
    proxy: { '/api': { target: 'http://localhost:8001', changeOrigin: true } },
  },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 2000,
  },
  };
});
