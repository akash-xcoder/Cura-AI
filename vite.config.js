import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// Serves /api/bolna and /api/patient-account from api/*.js during `vite dev`, the same files Vercel runs in production.
function localApi(env) {
  return {
    name: 'local-api',
    configureServer(server) {
      Object.assign(process.env, env);
      for (const name of ['bolna', 'patient-account']) {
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
  // the local api functions need the Bolna key, the Supabase secret key and the Supabase URL/key (to check who is calling)
  const prefixes = ['BOLNA_', 'VITE_SUPABASE_', 'SUPABASE_SECRET', 'SUPABASE_SERVICE'];
  // On a dev-server restart, drop only the values an earlier start copied into process.env, so a key
  // added to .env later reaches the api functions. Values that were in the real environment from the
  // start (e.g. Vercel's environment variables during a deploy, where there is no .env file) are kept.
  globalThis.__curaStartEnv ??= { ...process.env };
  for (const k of Object.keys(process.env)) {
    if (prefixes.some((p) => k.startsWith(p)) && !(k in globalThis.__curaStartEnv)) delete process.env[k];
  }
  const env = loadEnv(mode, process.cwd(), prefixes);
  return {
    plugins: [react(), localApi(env)],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    build: { chunkSizeWarningLimit: 900 },
  };
});
