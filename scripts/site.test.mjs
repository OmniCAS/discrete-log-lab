import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {setLang, localizedData} from '../web/i18n.js';
import {bookModel, homeHTML, contentsHTML, algorithmsIndexHTML, algorithmPageHTML, articlePageHTML, searchHTML} from '../web/book.js';
import {systemMapHTML} from '../web/system-map.js';
import {commentPages, commentConfig} from '../web/comments.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = JSON.parse(await fs.readFile(path.join(root, 'dist/data.json'), 'utf8'));

test('monograph, system map, Lean 4 cards, complexity ladder, and search render cleanly in ZH and EN', () => {
  for (const l of ['zh', 'en']) {
    setLang(l, {persist: false, emit: false});
    const d = localizedData(raw, l);
    const model = bookModel(d);
    assert.ok(model.chapters.length >= 20);
    assert.ok(homeHTML(model, d).includes('hero-fig'));
    assert.ok(systemMapHTML(d).includes('data-system-map'));
    assert.ok(contentsHTML(model).includes('part-foundations'));
    assert.ok(algorithmsIndexHTML(d, new URLSearchParams('view=complexity')).includes('complexity-table'));

    const bsgsPage = algorithmPageHTML(model, d, 'bsgs');
    assert.ok(bsgsPage.html.includes('id="lean-card"'));
    const dhPage = articlePageHTML(model, d, 'dh-and-group-trapdoors');
    assert.ok(dhPage.html.includes('id="lean-card"') && dhPage.html.includes('<svg viewBox='));
    assert.ok(searchHTML(d, 'Pohlig').includes('pohlig-hellman'));
  }
  setLang('zh', {persist: false, emit: false});
});

test('ChatComment page list and configuration contract', () => {
  const model = bookModel(localizedData(raw, 'zh'));
  const pages = commentPages(model);
  assert.ok(pages.includes('/') && pages.includes('/algorithm/bsgs') && pages.includes('/read/dh-and-group-trapdoors'));
  assert.deepEqual(commentConfig('https://comments.lookeng.cn', 'discrete-log-lab'), {api: 'https://comments.lookeng.cn', site: 'discrete-log-lab'});
  assert.equal(commentConfig('http://insecure.local', 'discrete-log-lab'), null);
});
