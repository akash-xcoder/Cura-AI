import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// Serves /api/bolna, /api/whatsapp and /api/patient-account from api/*.js during `vite dev`, the same files Vercel runs in production.
function localApi(env) {
  return {
    name: 'local-api',
    configureServer(server) {
      Object.assign(process.env, env);
      for (const name of ['bolna', 'whatsapp', 'patient-account']) {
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
  const prefixes = ['BOLNA_', 'WHATSAPP_', 'VITE_SUPABASE_', 'SUPABASE_SECRET', 'SUPABASE_SERVICE'];
  // .env is the source of truth: drop values copied into process.env by an earlier start, otherwise
  // loadEnv keeps those stale copies and a key added to .env later never reaches the api functions
  for (const k of Object.keys(process.env)) if (prefixes.some((p) => k.startsWith(p))) delete process.env[k];
  const env = loadEnv(mode, process.cwd(), prefixes);
  return {
    plugins: [react(), localApi(env)],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    build: { chunkSizeWarningLimit: 900 },
  };
});
