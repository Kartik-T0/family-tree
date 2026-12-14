import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    watch: {
      ignored: ['**/.agents/**', '**/no-ai-slop-main/**'],
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          xyflow: ['@xyflow/react'],
          motion: ['framer-motion'],
        },
      },
    },
  },
});
