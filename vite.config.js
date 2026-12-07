import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import fs from 'node:fs';
import { handleGate } from './api/_gate.js';
import { handleSettings } from './api/_settings.js';

/** En développement, les réglages sont gardés dans un fichier local (ignoré par git). */
const devStore = (file) => ({
  configured: true,
  async read() { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } },
  async write(data) { fs.writeFileSync(file, JSON.stringify(data, null, 2)); },
});

/** En développement, sert /api/gate/* et /api/settings/* comme les fonctions Vercel (identifiants lus dans .env.local). */
const serve = (handle) => async (req, res) => {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  let body = {};
  try { body = raw ? JSON.parse(raw) : {}; } catch { /* corps invalide */ }
  const action = req.url.replace(/^\//, '').split('?')[0];
  const out = await handle(action, { method: req.method, headers: req.headers, body });
  res.statusCode = out.status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(out.body));
};
const gateDevServer = (env) => ({
  name: 'gate-dev-server',
  configureServer(server) {
    const store = devStore(path.resolve(process.cwd(), '.dev-settings.json'));
    server.middlewares.use('/api/gate/', serve((a, r) => handleGate(a, r, env)));
    server.middlewares.use('/api/settings/', serve((a, r) => handleSettings(a, r, store, env)));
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
