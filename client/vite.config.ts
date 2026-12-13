import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 3000,
    strictPort: false,
    // Vite's dev server rejects unknown Host headers; allow the tunnel/preview
    // domains the app is opened through instead of every host on the network.
    allowedHosts: ['localhost', '127.0.0.1', '.vercel.run', '.vercel.app', '.onmlai.com'],
    proxy: {
      '/socket.io': { target: 'http://127.0.0.1:3001', ws: true },
      '/api': { target: 'http://127.0.0.1:3001' },
    },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1800,
  },
});
