import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

// List the built JS and CSS in the service worker, so the whole app is saved for use without signal
function offlineFiles() {
  let outDir;
  return {
    name: 'kinetik-offline-files',
    apply: 'build',
    configResolved(config) { outDir = path.resolve(config.root, config.build.outDir); },
    closeBundle() {
      const files = readdirSync(path.join(outDir, 'assets')).filter((f) => /\.(js|css)$/.test(f)).sort().map((f) => `/assets/${f}`);
      const sw = path.join(outDir, 'sw.js');
      const empty = 'const BUILD_FILES = [];';
      const code = readFileSync(sw, 'utf8');
      if (!files.length || !code.includes(empty)) throw new Error('Could not list the built files in sw.js');
      writeFileSync(sw, code.replace(empty, `const BUILD_FILES = ${JSON.stringify(files)};`));
    }
  };
}

export default defineConfig({
  plugins: [offlineFiles()],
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
