import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const extraHosts = (process.env.VITE_ALLOWED_HOST ?? '')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean);

const BOOKS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'pdf');
const isBook = (name: string) => /^persian-tunings-[a-z0-9-]+\.pdf$/.test(name);
const bookNames = () =>
  fs.existsSync(BOOKS_DIR) ? fs.readdirSync(BOOKS_DIR).filter(isBook) : [];

/** Serves the book PDFs in dev, and copies them to dist/pdf on build. */
function booksPlugin(): Plugin {
  let isBuild = false;
  let outDir = '';
  return {
    name: 'books',
    configResolved(config) {
      isBuild = config.command === 'build';
      outDir = path.resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use('/pdf', (req, res, next) => {
        const name = path.basename((req.url ?? '').split('?')[0]);
        const file = path.join(BOOKS_DIR, name);
        if (!isBook(name) || !fs.existsSync(file)) return next();
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Length', String(fs.statSync(file).size));
        fs.createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      if (!isBuild) return;
      const names = bookNames();
      if (names.length === 0) return;
      const target = path.join(outDir, 'pdf');
      fs.mkdirSync(target, { recursive: true });
      for (const name of names) {
        fs.copyFileSync(path.join(BOOKS_DIR, name), path.join(target, name));
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), booksPlugin()],
  base: './',
  json: { stringify: true },
  server: extraHosts.length ? { allowedHosts: extraHosts } : {},
});
