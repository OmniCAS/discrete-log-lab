// Zero-dependency static site builder for Discrete Logarithm & Diffie-Hellman Lab.
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {renderMarkdown} from './markdown.mjs';
import {bookModel} from '../web/book.js';
import {commentConfig, commentPages} from '../web/comments.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function readJSON(rel) {
  return JSON.parse(await fs.readFile(path.join(root, rel), 'utf8'));
}

async function copyDir(src, dst) {
  await fs.mkdir(dst, {recursive: true});
  for (const ent of await fs.readdir(src, {withFileTypes: true})) {
    const s = path.join(src, ent.name);
    const d = path.join(dst, ent.name);
    if (ent.isDirectory()) await copyDir(s, d);
    else await fs.copyFile(s, d);
  }
}

async function loadLangPack(lang) {
  const [home, book, algorithms, complexity] = await Promise.all([
    readJSON(`content/${lang}/home.json`),
    readJSON(`content/${lang}/book.json`),
    readJSON(`content/${lang}/algorithms.json`),
    readJSON(`content/${lang}/complexity.json`),
  ]);
  const bookDir = path.join(root, 'docs/book', lang);
  const files = (await fs.readdir(bookDir)).filter(f => f.endsWith('.md')).sort();
  const articles = [];
  for (const f of files) {
    const id = f.replace(/\.md$/, '');
    const src = await fs.readFile(path.join(bookDir, f), 'utf8');
    const rendered = renderMarkdown(src);
    articles.push({id, ...rendered});
  }
  return {home, book, algorithms, complexity, articles};
}

export async function buildSite() {
  const dist = path.join(root, 'dist');
  await fs.rm(dist, {recursive: true, force: true});
  await copyDir(path.join(root, 'web'), dist);

  const [config, formalization, problems, benchmarks, zh, en] = await Promise.all([
    readJSON('site.config.json'),
    readJSON('lean/docs/formalization.json'),
    readJSON('content/problems.json'),
    readJSON('content/benchmarks.json'),
    loadLangPack('zh'),
    loadLangPack('en'),
  ]);

  const comments = commentConfig(process.env.CHATCOMMENT_API || '', process.env.CHATCOMMENT_SITE || '');
  const data = {config, formalization, problems, benchmarks, comments, zh, en};

  await fs.writeFile(path.join(dist, 'data.json'), JSON.stringify(data));
  const pages = commentPages(bookModel({...zh, config}));
  await fs.writeFile(path.join(dist, 'comment-pages.json'), JSON.stringify(pages, null, 2) + '\n');

  let commit = 'uncommitted';
  try {
    commit = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, stdio: ['ignore', 'pipe', 'ignore']}).toString().trim();
  } catch {}
  await fs.writeFile(
    path.join(dist, 'version.json'),
    JSON.stringify({slug: config.slug, repository: config.repository, commit, builtAt: new Date().toISOString()}, null, 2) + '\n',
  );
  return data;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const data = await buildSite();
  console.log(`Built dist/ (${data.zh.algorithms.length} algorithms, ${data.zh.articles.length} articles, ${data.problems.length} problems)`);
}
