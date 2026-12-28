import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'kinetik-fitness' });
});

// The mobile app keeps its own address inside its window, so it links here (via the run.app address)
// to open the real browser
app.get('/open', (_req, res) => {
  res.redirect(302, 'https://kinetik-app.cloud.run/');
});

// Serve built PWA static files with sensible caching
const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir, {
  setHeaders(res, filePath) {
    if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));

// SPA fallback
app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(port, host, () => {
  console.log(`Kinetik listening at http://localhost:${port}`);
});
