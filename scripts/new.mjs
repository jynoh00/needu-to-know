import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const config = JSON.parse(await fs.readFile(path.join(ROOT, 'blog.config.json'), 'utf8'));
const [category, slug, ...titleWords] = process.argv.slice(2);
const title = titleWords.join(' ');
const categories = Object.keys(config.categories);

if (!categories.includes(category) || !slug || !title) {
  console.log(`사용법: npm run new -- <카테고리> <slug> <제목>
  카테고리: ${categories.map((k) => `${k}(${config.categories[k].label})`).join(', ')}
  slug: 주소에 쓰일 영문 소문자와 - (예: redis-streams)

예시: npm run new -- tech redis-streams "Redis Streams 컨슈머 그룹 정리"`);
  process.exit(1);
}
if (!/^[a-z0-9-]+$/.test(slug)) {
  console.log('slug는 영문 소문자, 숫자, - 만 쓸 수 있습니다.');
  process.exit(1);
}

const now = new Date(Date.now() + 9 * 60 * 60 * 1000); // KST
const date = now.toISOString().slice(0, 10);
const file = path.join(ROOT, 'content/posts', `${date}-${slug}.md`);

const existing = (await fs.readdir(path.join(ROOT, 'content/posts'))).find((f) => f.replace(/^\d{4}-\d{2}-\d{2}-/, '') === `${slug}.md`);
if (existing) {
  console.log(`이미 같은 slug의 글이 있습니다: content/posts/${existing}`);
  process.exit(1);
}

const template = await fs.readFile(path.join(ROOT, 'templates', `${category}.md`), 'utf8');
await fs.writeFile(file, template.replaceAll('{{title}}', title).replaceAll('{{date}}', date).replaceAll('{{slug}}', slug));
await fs.mkdir(path.join(ROOT, 'content/images', slug), { recursive: true });

console.log(`✓ content/posts/${date}-${slug}.md
✓ content/images/${slug}/  (이 글의 이미지를 여기에 넣고 ![설명](/images/${slug}/파일명.png)로 씁니다)
썸네일: 이미지를 content/images/${slug}/ 에 넣고 thumbnail: /images/${slug}/파일명.png 로 적습니다. 비워 두면 글자 썸네일이 나옵니다.`);
