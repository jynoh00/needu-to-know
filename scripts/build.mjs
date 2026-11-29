import fs from 'node:fs/promises';
import path from 'node:path';
import { Marked } from 'marked';
import hljs from 'highlight.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const POSTS_DIR = path.join(ROOT, 'content/posts');
const IMAGES_DIR = path.join(ROOT, 'content/images');
const SRC_DIR = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'dist');

const config = JSON.parse(await fs.readFile(path.join(ROOT, 'blog.config.json'), 'utf8'));

// GitHub Actions에서 configure-pages가 넘겨 준다. 로컬에서는 비어 있다.
const BASE = (process.env.BASE_PATH ?? '').replace(/\/$/, '');
const SITE_URL = (process.env.SITE_URL ?? '').replace(/\/$/, '');
const MERMAID_SRC = 'https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.esm.min.mjs';
const FONT_CSS = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';

const url = (p) => `${BASE}${p}`;

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------- front matter ----------

function parseValue(raw) {
  const v = raw.trim();
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (v.startsWith('[') && v.endsWith(']')) {
    return v
      .slice(1, -1)
      .split(',')
      .map((s) => s.trim().replace(/^["']|["']$/g, ''))
      .filter(Boolean);
  }
  return v.replace(/^["']|["']$/g, '');
}

function parseFrontMatter(source, file) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) throw new Error(`${file}: 파일 맨 위에 --- 로 감싼 정보(front matter)가 없습니다.`);
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const idx = line.indexOf(':');
    if (idx === -1) throw new Error(`${file}: front matter 줄 형식이 잘못됐습니다 → "${line}"`);
    data[line.slice(0, idx).trim()] = parseValue(line.slice(idx + 1));
  }
  return { data, body: match[2] };
}

// ---------- markdown ----------

function slugifyHeading(text) {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z#0-9]+;/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
}

function createMarkdown() {
  const state = { hasMermaid: false, ids: new Map() };
  const md = new Marked({ gfm: true });

  md.use({
    walkTokens(token) {
      // 루트 기준 경로(/images/...)에 GitHub Pages 하위 경로를 붙인다.
      if ((token.type === 'link' || token.type === 'image') && /^\/(?!\/)/.test(token.href)) {
        token.href = url(token.href);
      }
    },
    renderer: {
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        let id = slugifyHeading(inner) || 'section';
        const seen = state.ids.get(id) ?? 0;
        state.ids.set(id, seen + 1);
        if (seen) id = `${id}-${seen}`;
        return `<h${depth} id="${id}"><a class="anchor" href="#${id}">${inner}</a></h${depth}>\n`;
      },
      code({ text, lang }) {
        const language = (lang ?? '').split(/\s/)[0];
        if (language === 'mermaid') {
          state.hasMermaid = true;
          return `<pre class="mermaid">${escapeHtml(text)}</pre>\n`;
        }
        const highlighted =
          language && hljs.getLanguage(language)
            ? hljs.highlight(text, { language }).value
            : escapeHtml(text);
        const label = language ? `<span class="code-lang">${escapeHtml(language)}</span>` : '';
        return `<div class="code-block">${label}<pre><code class="hljs">${highlighted}</code></pre></div>\n`;
      },
      link({ href, title, tokens }) {
        const inner = this.parser.parseInline(tokens);
        const external = /^https?:\/\//.test(href);
        const attrs = [`href="${escapeHtml(href)}"`];
        if (title) attrs.push(`title="${escapeHtml(title)}"`);
        if (external) attrs.push('target="_blank" rel="noopener noreferrer"');
        return `<a ${attrs.join(' ')}>${inner}</a>`;
      },
      image({ href, title, text }) {
        const img = `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}" loading="lazy">`;
        return title ? `<figure>${img}<figcaption>${escapeHtml(title)}</figcaption></figure>` : img;
      },
    },
  });

  return {
    render(body) {
      state.hasMermaid = false;
      state.ids = new Map();
      const html = md
        .parse(body)
        .replace(/<table>/g, '<div class="table-wrap"><table>')
        .replace(/<\/table>/g, '</table></div>');
      return { html, hasMermaid: state.hasMermaid };
    },
  };
}

// ---------- posts ----------

const formatDate = (d) => d.replaceAll('-', '.');

async function loadPosts() {
  const markdown = createMarkdown();
  const files = (await fs.readdir(POSTS_DIR)).filter((f) => f.endsWith('.md')).sort();
  const posts = [];

  for (const file of files) {
    const source = await fs.readFile(path.join(POSTS_DIR, file), 'utf8');
    const { data, body } = parseFrontMatter(source, file);

    for (const key of ['title', 'date', 'category']) {
      if (!data[key]) throw new Error(`${file}: front matter에 ${key}가 없습니다.`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) throw new Error(`${file}: date는 YYYY-MM-DD 형식이어야 합니다.`);
    if (!config.categories[data.category]) {
      throw new Error(`${file}: category "${data.category}"가 없습니다. (${Object.keys(config.categories).join(', ')})`);
    }
    if (typeof data.thumbnail === 'string' && data.thumbnail.startsWith('/images/')) {
      const imageFile = path.join(IMAGES_DIR, data.thumbnail.slice('/images/'.length));
      if (!(await exists(imageFile))) {
        throw new Error(`${file}: 썸네일 이미지가 없습니다 → content${data.thumbnail} (이미지를 넣거나 thumbnail 값을 비워 주세요)`);
      }
    }

    const slug = data.slug || file.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '');
    const { html, hasMermaid } = markdown.render(body);

    posts.push({
      ...data,
      tags: Array.isArray(data.tags) ? data.tags : data.tags ? [data.tags] : [],
      slug,
      html,
      hasMermaid,
      path: `/posts/${encodeURIComponent(slug)}/`,
    });
  }

  const slugs = new Set();
  for (const p of posts) {
    if (slugs.has(p.slug)) throw new Error(`slug "${p.slug}"가 겹칩니다. 파일 이름이나 slug를 바꿔 주세요.`);
    slugs.add(p.slug);
  }

  return posts.sort((a, b) => (a.date === b.date ? b.slug.localeCompare(a.slug) : b.date.localeCompare(a.date)));
}

// ---------- templates ----------

function layout({ title, description, body, current = '', path: pagePath = '/', extraHead = '' }) {
  const fullTitle = title ? `${title} | ${config.title}` : config.title;
  const navItems = [['all', { label: '전체 글' }, '/posts/'], ...Object.entries(config.categories).map(([k, c]) => [k, c, `/category/${k}/`])];
  const nav = navItems
    .map(
      ([key, c, href]) =>
        `<a href="${url(href)}"${current === key ? ' aria-current="page"' : ''}>${escapeHtml(c.label)}</a>`,
    )
    .join('');
  const canonical = SITE_URL ? `<link rel="canonical" href="${SITE_URL}${pagePath}">` : '';
  const feed = SITE_URL ? `<link rel="alternate" type="application/rss+xml" title="${escapeHtml(config.title)}" href="${url('/feed.xml')}">` : '';

  return `<!doctype html>
<html lang="${config.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(fullTitle)}</title>
<meta name="description" content="${escapeHtml(description || config.description)}">
<meta property="og:title" content="${escapeHtml(fullTitle)}">
<meta property="og:description" content="${escapeHtml(description || config.description)}">
<meta property="og:type" content="${pagePath.startsWith('/posts/') && pagePath !== '/posts/' ? 'article' : 'website'}">
${canonical}
${feed}
<link rel="icon" href="${url('/assets/favicon.svg')}" type="image/svg+xml">
<link rel="stylesheet" href="${FONT_CSS}">
<link rel="stylesheet" href="${url('/assets/styles.css')}">
${extraHead}
</head>
<body>
<header class="site-header">
  <div class="container site-header__inner">
    <a class="logo" href="${url('/')}" aria-label="${escapeHtml(config.title)}">${logoMark()}</a>
    <nav class="site-nav">${nav}</nav>
  </div>
</header>
<main>
${body}
</main>
<footer class="site-footer">
  <div class="container site-footer__inner">
    <span class="site-footer__links">${config.links
      .map((l) => `<a href="${escapeHtml(l.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.label)}</a>`)
      .join('')}</span>
  </div>
</footer>
</body>
</html>
`;
}

// "NeedU to Know" → <b>NeedU</b> <span>to Know</span>
function logoMark() {
  const [head, ...rest] = config.title.split(' ');
  return `<span class="logo__head">${escapeHtml(head)}</span>${rest.length ? `<span class="logo__tail">${escapeHtml(rest.join(' '))}</span>` : ''}`;
}

function thumbnail(post) {
  if (post.thumbnail) {
    const src = post.thumbnail.startsWith('/') ? url(post.thumbnail) : post.thumbnail;
    return `<img src="${escapeHtml(src)}" alt="" loading="lazy">`;
  }
  const label = post.tags[0] ?? config.categories[post.category].label;
  return `<span class="thumb-fallback thumb-fallback--${post.category}">${escapeHtml(label)}</span>`;
}

function postList(posts) {
  if (!posts.length) return '<p class="empty">아직 글이 없습니다.</p>';
  return `<ul class="post-list">${posts
    .map(
      (p) => `
  <li>
    <a class="post-item" href="${url(p.path)}">
      <div class="post-item__text">
        <span class="post-item__category">${escapeHtml(config.categories[p.category].label)}</span>
        <h2 class="post-item__title">${escapeHtml(p.title)}</h2>
        ${p.description ? `<p class="post-item__desc">${escapeHtml(p.description)}</p>` : ''}
        <span class="post-item__meta">${formatDate(p.date)}</span>
      </div>
      <div class="post-item__thumb">${thumbnail(p)}</div>
    </a>
  </li>`,
    )
    .join('')}
</ul>`;
}

function listPage(posts, current) {
  const category = config.categories[current];
  const heading = category.label;
  const description = category.description;
  return layout({
    title: heading,
    description,
    current,
    path: `/category/${current}/`,
    body: `
<section class="container hero">
  <h1 class="hero__title">${escapeHtml(heading)}</h1>
  <p class="hero__desc">${escapeHtml(description)}</p>
</section>
<section class="container">
  ${postList(posts)}
</section>`,
  });
}

function allPostsPage(posts) {
  const heading = '전체 글';
  return layout({
    title: heading,
    current: 'all',
    path: '/posts/',
    body: `
<section class="container hero">
  <h1 class="hero__title">${heading}</h1>
</section>
<section class="container">
  ${postList(posts)}
</section>`,
  });
}

function homePage(posts) {
  const lines = config.hero?.lines ?? [config.description];
  return layout({
    path: '/',
    body: `
<section class="intro">
  <div class="intro__glow" aria-hidden="true"></div>
  <div class="container intro__inner">
    <h1 class="intro__title">${logoMark()}</h1>
    <p class="intro__desc">${lines.map(escapeHtml).join('<br>')}</p>
  </div>
  <a class="intro__scroll" href="#posts" aria-label="최근 글로 이동"><span></span></a>
</section>
<section class="container recent" id="posts">
  <h2 class="recent__title">최근 글</h2>
  ${postList(posts.slice(0, 5))}
</section>`,
  });
}

function postPage(post, posts) {
  const category = config.categories[post.category];
  const related = posts.filter((p) => p !== post && p.category === post.category).slice(0, 3);
  const mermaid = post.hasMermaid
    ? `<script type="module">import mermaid from '${MERMAID_SRC}';mermaid.initialize({ startOnLoad: true, theme: 'neutral', fontFamily: 'inherit' });</script>`
    : '';

  return layout({
    title: post.title,
    description: post.description,
    current: post.category,
    path: post.path,
    extraHead: mermaid,
    body: `
<article class="article container container--narrow">
  <header class="article__header">
    <a class="article__category" href="${url(`/category/${post.category}/`)}">${escapeHtml(category.label)}</a>
    <h1 class="article__title">${escapeHtml(post.title)}</h1>
    ${post.description ? `<p class="article__desc">${escapeHtml(post.description)}</p>` : ''}
    <div class="article__meta">${escapeHtml(post.author || config.author)} · ${formatDate(post.date)}</div>
  </header>
  ${post.thumbnail ? `<div class="article__cover">${thumbnail(post)}</div>` : ''}
  <div class="prose">
${post.html}
  </div>
  ${post.tags.length ? `<ul class="tags">${post.tags.map((t) => `<li>#${escapeHtml(t)}</li>`).join('')}</ul>` : ''}
</article>
${
  related.length
    ? `<section class="related container container--narrow">
  <h2 class="related__title">${escapeHtml(category.label)}의 다른 글</h2>
  ${postList(related)}
</section>`
    : ''
}`,
  });
}

function notFoundPage() {
  return layout({
    title: '페이지를 찾을 수 없습니다',
    path: '/404.html',
    body: `
<section class="container hero hero--center">
  <h1 class="hero__title">페이지를 찾을 수 없습니다</h1>
  <p class="hero__desc">주소가 바뀌었거나 삭제된 글입니다.</p>
  <a class="button" href="${url('/')}">홈으로</a>
</section>`,
  });
}

function feed(posts) {
  const items = posts
    .slice(0, 20)
    .map(
      (p) => `<item>
  <title>${escapeHtml(p.title)}</title>
  <link>${SITE_URL}${p.path}</link>
  <guid>${SITE_URL}${p.path}</guid>
  <pubDate>${new Date(`${p.date}T00:00:00+09:00`).toUTCString()}</pubDate>
  <description>${escapeHtml(p.description ?? '')}</description>
</item>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${escapeHtml(config.title)}</title>
<link>${SITE_URL}/</link>
<description>${escapeHtml(config.description)}</description>
${items}
</channel></rss>
`;
}

function sitemap(posts) {
  const paths = ['/', '/posts/', ...Object.keys(config.categories).map((k) => `/category/${k}/`), ...posts.map((p) => p.path)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `<url><loc>${SITE_URL}${p}</loc></url>`).join('\n')}
</urlset>
`;
}

// ---------- write ----------

async function write(relPath, content) {
  const file = path.join(OUT, relPath);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, content);
}

async function exists(p) {
  return fs.access(p).then(
    () => true,
    () => false,
  );
}

const started = Date.now();
const posts = await loadPosts();

await fs.rm(OUT, { recursive: true, force: true });
await fs.mkdir(OUT, { recursive: true });

await write('index.html', homePage(posts));
await write('posts/index.html', allPostsPage(posts));
for (const key of Object.keys(config.categories)) {
  await write(`category/${key}/index.html`, listPage(posts.filter((p) => p.category === key), key));
}
for (const post of posts) {
  await write(`posts/${post.slug}/index.html`, postPage(post, posts));
}
await write('404.html', notFoundPage());
await write('.nojekyll', '');
if (SITE_URL) {
  await write('feed.xml', feed(posts));
  await write('sitemap.xml', sitemap(posts));
}

await fs.cp(SRC_DIR, path.join(OUT, 'assets'), { recursive: true });
if (await exists(IMAGES_DIR)) await fs.cp(IMAGES_DIR, path.join(OUT, 'images'), { recursive: true });

console.log(
  `✓ 글 ${posts.length}개 빌드 완료 · ${Date.now() - started}ms${BASE ? ` · base ${BASE}` : ''}`,
);
