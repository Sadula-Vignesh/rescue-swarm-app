import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { host: '0.0.0.0', proxy: { '/api': `http://127.0.0.1:${process.env.API_PORT || '8787'}` } },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: { manualChunks: { animation: ['motion', 'lenis'], react: ['react', 'react-dom'] } },
    },
  },
});
