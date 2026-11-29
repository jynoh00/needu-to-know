import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT ?? 4000);
const WATCH = ['content', 'src', 'scripts/build.mjs', 'blog.config.json'];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8',
};

function build() {
  const result = spawnSync(process.execPath, [path.join(ROOT, 'scripts/build.mjs')], {
    stdio: 'inherit',
    env: { ...process.env, BASE_PATH: '', SITE_URL: '' },
  });
  if (result.status !== 0) console.log('✗ 빌드 실패 — 위 메시지를 확인하세요. 파일을 고치면 다시 빌드합니다.');
}

build();

let timer;
for (const target of WATCH) {
  fs.watch(path.join(ROOT, target), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(build, 150);
  });
}

http
  .createServer((req, res) => {
    let file = path.join(OUT, decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!file.startsWith(OUT)) {
      res.writeHead(403).end();
      return;
    }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) {
      res.writeHead(404, { 'Content-Type': TYPES['.html'] });
      fs.createReadStream(path.join(OUT, '404.html')).pipe(res);
      return;
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  })
  .listen(PORT, () => console.log(`→ http://localhost:${PORT} (파일을 저장하면 자동으로 다시 빌드합니다. 새로고침해서 확인하세요)`));
