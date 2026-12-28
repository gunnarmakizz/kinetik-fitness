import compression from 'compression';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.disable('x-powered-by');
app.use(compression());
app.use((_req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  });
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'kinetik-fitness' });
});

// The mobile app keeps its own address inside its window, so it links here (via the run.app address)
// to open the real browser
app.get('/open', (_req, res) => {
  res.redirect(302, 'https://kinetik-app.cloud.run/');
});

const distDir = path.join(__dirname, 'dist');
// Built files have a unique name per version, so phones can keep them. A missing one is a real 404, never a page.
app.use('/assets', express.static(path.join(distDir, 'assets'), { immutable: true, maxAge: '1y', index: false }), (_req, res) => {
  res.status(404).type('text').send('Not found');
});
// Everything else is checked for a newer copy each time
app.use(express.static(distDir, {
  setHeaders(res) { res.setHeader('Cache-Control', 'no-cache'); }
}));

// SPA fallback
app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'), { headers: { 'Cache-Control': 'no-cache' } });
});

app.listen(port, host, () => {
  console.log(`Kinetik listening at http://localhost:${port}`);
});
