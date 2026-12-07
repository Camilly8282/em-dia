import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // Lê o PORT da API no .env da raiz (permite rodar a API fora da 3000).
  const env = loadEnv(mode, '../../', '');
  const apiTarget = env.API_PROXY_TARGET || `http://localhost:${env.PORT || 3000}`;
  return {
    plugins: [react()],
    server: { port: 5173, proxy: { '/api': apiTarget } },
  };
});
