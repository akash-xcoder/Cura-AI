import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// Serves /api/bolna and /api/whatsapp from api/*.js during `vite dev`, the same files Vercel runs in production.
function localApi(env) {
  return {
    name: 'local-api',
    configureServer(server) {
      Object.assign(process.env, env);
      for (const name of ['bolna', 'whatsapp']) {
        server.middlewares.use(`/api/${name}`, async (req, res) => {
          const { default: handler } = await server.ssrLoadModule(`/api/${name}.js`);
          req.url = req.originalUrl;
          handler(req, res);
        });
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  // the local api functions need the Bolna / WhatsApp keys and the Supabase URL/key (to check who is calling)
  const env = loadEnv(mode, process.cwd(), ['BOLNA_', 'WHATSAPP_', 'VITE_SUPABASE_']);
  return {
    plugins: [react(), localApi(env)],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    build: { chunkSizeWarningLimit: 900 },
  };
});
