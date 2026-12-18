#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildSite} from './build.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const pi = process.argv.indexOf('--port');
const port = Number(pi > -1 ? process.argv[pi + 1] : (process.env.PORT || 10374));
const host = process.env.HOST || '127.0.0.1';
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml'};

await buildSite();
http.createServer(async (req, res) => {
  const rel = ((req.url || '/').split('?')[0] === '/' ? 'index.html' : (req.url || '/').split('?')[0].replace(/^\/+/, ''));
  const full = path.resolve(distDir, rel);
  if (!full.startsWith(distDir)) return res.writeHead(403).end('Forbidden');
  try {
    const body = await fs.readFile(full);
    res.writeHead(200, {'Content-Type': MIME[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-store'});
    res.end(body);
  } catch { if (!res.headersSent) res.writeHead(404).end('Not found'); }
}).listen(port, host, () => console.log(`discrete-log-lab preview: http://${host}:${port}`));
