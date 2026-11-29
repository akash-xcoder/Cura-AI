import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// Serves /api/bolna from api/bolna.js during `vite dev`, the same file Vercel runs in production.
function localApi(env) {
  return {
    name: 'local-api',
    configureServer(server) {
      Object.assign(process.env, env);
      server.middlewares.use('/api/bolna', async (req, res) => {
        const { default: handler } = await server.ssrLoadModule('/api/bolna.js');
        req.url = req.originalUrl;
        handler(req, res);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // the local /api/bolna function needs the Bolna key and the Supabase URL/key (to check who is calling)
  const env = loadEnv(mode, process.cwd(), ['BOLNA_', 'VITE_SUPABASE_']);
  return {
    plugins: [react(), localApi(env)],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    build: { chunkSizeWarningLimit: 900 },
  };
});
