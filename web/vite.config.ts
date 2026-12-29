import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const api = process.env.API_URL ?? 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    // Vite transmet ces requêtes à l'API : pas de problème CORS
    proxy: {
      '/api': api,
      '/socket.io': { target: api, ws: true },
    },
  },
});