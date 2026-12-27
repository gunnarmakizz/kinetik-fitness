import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('node_modules') &&
            (id.includes('/firebase/') || id.includes('/@firebase/'))
          ) {
            return 'firebase';
          }
        }
      }
    }
  }
});
