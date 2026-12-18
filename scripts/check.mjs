// Structural, bilingual, TeX-hygiene, internal-link, and public-boundary checker.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildSite} from './build.mjs';
import {setLang, localizedData} from '../web/i18n.js';
import {parseRoute} from '../web/lib.js';
import {bookModel, homeHTML, contentsHTML, partPageHTML, algorithmsIndexHTML, algorithmPageHTML, articlePageHTML, frame} from '../web/book.js';
import {systemMapHTML} from '../web/system-map.js';
import {dhSandboxHTML} from '../web/dh-sandbox.js';
import {problemsPageHTML} from '../web/problems.js';
import {labPageHTML} from '../web/lab.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = await buildSite();

// 1. Bilingual parity check
assert.deepEqual(
  raw.zh.book.parts.map(p => [p.id, p.chapters.map(c => `${c.kind}:${c.ref}`)]),
  raw.en.book.parts.map(p => [p.id, p.chapters.map(c => `${c.kind}:${c.ref}`)]),
  'ZH and EN book structures must match',
);
assert.deepEqual(raw.zh.algorithms.map(a => a.id), raw.en.algorithms.map(a => a.id), 'ZH/EN algorithm IDs must match');
assert.deepEqual(raw.zh.articles.map(a => a.id), raw.en.articles.map(a => a.id), 'ZH/EN article IDs must match');
assert.deepEqual(raw.zh.complexity.rows.map(r => r.id), raw.en.complexity.rows.map(r => r.id), 'ZH/EN complexity rows must match');

const stripTags = html => html
  .replace(/<pre>[\s\S]*?<\/pre>/g, ' ')
  .replace(/<code>[\s\S]*?<\/code>/g, ' ')
  .replace(/<svg[\s\S]*?<\/svg>/g, ' ')
  .replace(/<[^>]+>/g, ' ');

// 2. Render every page in ZH and EN and assert zero leftover TeX / Markdown / dead internal links
for (const lang of ['zh', 'en']) {
  setLang(lang, {persist: false, emit: false});
  const d = localizedData(raw, lang);
  const model = bookModel(d);
  const pages = {
    home: homeHTML(model, d),
    map: systemMapHTML(d),
    contents: contentsHTML(model),
    algCards: algorithmsIndexHTML(d, new URLSearchParams()),
    algLadder: algorithmsIndexHTML(d, new URLSearchParams('view=complexity')),
    dh1: dhSandboxHTML(new URLSearchParams('mode=ffdhe')),
    dh2: dhSandboxHTML(new URLSearchParams('mode=subgroup')),
    dh3: dhSandboxHTML(new URLSearchParams('mode=logjam')),
    dh4: dhSandboxHTML(new URLSearchParams('mode=anomalous')),
    problems: problemsPageHTML(d),
    lab: labPageHTML(d),
  };

  for (const part of model.parts) {
    pages[`part:${part.id}`] = partPageHTML(model, part.id);
  }
  for (const alg of d.algorithms) {
    const p = algorithmPageHTML(model, d, alg.id);
    assert.ok(p, `Missing algorithm page ${lang}/${alg.id}`);
    pages[`alg:${alg.id}`] = frame(model, p.chapter, p.html);
  }
  for (const art of d.articles) {
    const p = articlePageHTML(model, d, art.id);
    assert.ok(p, `Missing article page ${lang}/${art.id}`);
    assert.ok(!p.html.includes('data-figure="'), `Unexpanded figure placeholder in ${lang}/${art.id}`);
    pages[`art:${art.id}`] = frame(model, p.chapter, p.html);
  }

  for (const [name, html] of Object.entries(pages)) {
    const plain = stripTags(html);
    const bad = plain.match(/\\[A-Za-z]+|\*\*|[\uE000\uE001]/);
    assert.equal(bad, null, `${lang}/${name}: leftover TeX/Markdown token "${bad?.[0]}"`);

    for (const m of html.matchAll(/href="(#\/[^"]*)"/g)) {
      const {path: rPath} = parseRoute(m[1].replaceAll('&amp;', '&'));
      const [, head, id] = rPath.split('/');
      const ok = rPath === '/'
        || ['map', 'contents', 'algorithms', 'dh', 'problems', 'lab', 'login', 'search'].includes(head)
        || (head === 'part' && Boolean(model.part(id)))
        || (head === 'algorithm' && Boolean((d.algorithms || []).find(a => a.id === id)))
        || (head === 'read' && Boolean((d.articles || []).find(a => a.id === id)));
      assert.ok(ok, `${lang}/${name}: broken internal route ${m[1]}`);
    }
  }
}
setLang('zh', {persist: false, emit: false});

// 3. Public OmniCAS track leakage guard: ensure zero private/ATG research strings leak into OmniCAS public dist/
if (String(raw.config?.repository || '').startsWith('OmniCAS/')) {
  const distData = await fs.readFile(path.join(root, 'dist/data.json'), 'utf8');
  const forbidden = ['atg.lookeng', '-p.lookeng.cn', '算术张量', 'amts-ic', 'btrd-dlp', 'cwfb-kangaroo', 'RexWzh/'];
  for (const needle of forbidden) {
    assert.ok(!distData.includes(needle), `Public OmniCAS build must not contain private research token: ${needle}`);
  }
}

console.log('Site check passed: ZH/EN parity, TeX hygiene, internal routes, and track boundary verified.');
