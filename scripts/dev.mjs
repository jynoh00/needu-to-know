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

// 브라우저가 이 주소에 SSE로 붙어 있다가, 빌드가 성공하면 'reload' 이벤트를 받고 새로고침한다.
const RELOAD_PATH = '/__livereload';
const clients = new Set();

// dev 서버가 HTML을 내보낼 때만 붙이는 스크립트. dist/ 파일과 배포 결과에는 들어가지 않는다.
const RELOAD_SCRIPT = `<script>
(() => {
  let lost = false;
  const es = new EventSource('${RELOAD_PATH}');
  es.addEventListener('reload', () => location.reload());
  es.onerror = () => { lost = true; };
  es.onopen = () => { if (lost) location.reload(); };
})();
</script>`;

function notifyReload() {
  for (const res of clients) res.write('event: reload\ndata: \n\n');
}

function build() {
  const result = spawnSync(process.execPath, [path.join(ROOT, 'scripts/build.mjs')], {
    stdio: 'inherit',
    env: { ...process.env, BASE_PATH: '', SITE_URL: '' },
  });
  if (result.status !== 0) {
    console.log('✗ 빌드 실패 — 위 메시지를 확인하세요. 파일을 고치면 다시 빌드합니다.');
    return;
  }
  notifyReload();
}

function sendHtml(res, status, file) {
  const html = fs.readFileSync(file, 'utf8');
  const body = html.includes('</body>') ? html.replace('</body>', `${RELOAD_SCRIPT}\n</body>`) : html + RELOAD_SCRIPT;
  res.writeHead(status, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store' });
  res.end(body);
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
    if (req.url === RELOAD_PATH) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      res.write(': connected\n\n');
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }

    let file = path.join(OUT, decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!file.startsWith(OUT)) {
      res.writeHead(403).end();
      return;
    }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) {
      sendHtml(res, 404, path.join(OUT, '404.html'));
      return;
    }
    if (path.extname(file) === '.html') {
      sendHtml(res, 200, file);
      return;
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  })
  .listen(PORT, () => console.log(`→ http://localhost:${PORT} (파일을 저장하면 다시 빌드하고 열려 있는 페이지를 자동으로 새로고침합니다)`));
