// Zero-dependency Markdown -> HTML renderer shared by OmniCAS templates.
import {escapeHTML, inlineHTML, mathHTML, INLINE_TOKEN} from '../web/lib.js';

function slugify(text) {
  return 's-' + String(text)
    .toLowerCase()
    .replace(/[`$*]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '') || 'section';
}

// First paragraph of the article as a card summary. Inline tokens ($math$, `code`, **bold**, [links]) are kept
// whole or dropped, never cut in half, so the summary can be passed through inlineHTML safely.
export function summarize(source, limit = 150) {
  const first = source
    .replace(/\r\n/g, '\n')
    .replace(/```[\s\S]*?```/g, '')
    .split(/\n\s*\n/)
    .map(block => block.trim())
    .find(block => block && !/^(#{1,6}\s|\$\$|\||>|\s*[-*]\s|\s*\d+\.\s)/.test(block)) || '';
  const parts = first.replace(/\s+/g, ' ').split(INLINE_TOKEN).filter(part => part !== '');
  let out = '', used = 0;
  for (const part of parts) {
    const isToken = INLINE_TOKEN.test(part) && part.match(INLINE_TOKEN)[0] === part;
    const visible = isToken ? part.replace(/^\[([^\]]+)\]\([^)]*\)$/, '$1').replace(/^(\*\*?|\$\$?|`)|(\*\*?|\$\$?|`)$/g, '').length : part.length;
    if (used + visible <= limit) { out += part; used += visible; continue; }
    if (!isToken) {
      const room = part.slice(0, Math.max(0, limit - used));
      const cut = Math.max(room.lastIndexOf(' '), room.lastIndexOf('，'), room.lastIndexOf('、'), room.lastIndexOf('；'));
      let kept = cut > room.length * 0.5 ? room.slice(0, cut) : room;
      if (kept === room && /[A-Za-z]/.test(part[room.length] || '')) kept = kept.replace(/[A-Za-z]+$/, '');  // never stop inside a Latin word
      out += kept.replace(/[\s，、；,;:(（]+$/, '');
    }
    return out.trimEnd() + '…';
  }
  return out.trim();
}

export function renderMarkdown(source) {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const toc = [];
  const out = [];
  let i = 0;

  const isBlockStart = line =>
    /^(#{1,6}\s|```|\$\$|> |\s*[-*]\s|\s*\d+\.\s|\|.*\|)/.test(line);

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    const fence = line.match(/^```(\S*)(?:\s+(.*))?$/);
    if (fence) {
      const lang = fence[1], arg = (fence[2] || '').trim();
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) { buf.push(lines[i]); i++; }
      i++;
      if (lang === 'figure') {
        const figId = arg || buf.join('').trim();
        out.push(`<div class="figure" data-figure="${escapeHTML(figId)}"></div>`);
      } else {
        out.push(`<pre><code${lang ? ` class="lang-${escapeHTML(lang)}"` : ''}>${escapeHTML(buf.join('\n'))}</code></pre>`);
      }
      continue;
    }

    if (line.trim().startsWith('$$')) {
      if (line.trim().endsWith('$$') && line.trim().length > 4) {
        out.push(`<div class="math-display">${mathHTML(line.trim().slice(2, -2))}</div>`);
        i++;
      } else {
        const buf = [line.trim().slice(2)];
        i++;
        while (i < lines.length && !lines[i].trim().endsWith('$$')) { buf.push(lines[i]); i++; }
        if (i < lines.length) buf.push(lines[i].trim().slice(0, -2));
        i++;
        out.push(`<div class="math-display">${mathHTML(buf.join('\n'))}</div>`);
      }
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const title = heading[2].trim();
      const id = slugify(title);
      toc.push({level, id, title});
      out.push(`<h${level} id="${escapeHTML(id)}">${inlineHTML(title)}</h${level}>`);
      i++;
      continue;
    }

    // A question is visible on first reading. Only its worked solution folds away.
    const check = line.match(/^> (自测：|Check: )(.+)$/);
    if (check) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      const sol = lines[j]?.match(/^> (解答：|Solution: )(.+)$/);
      const zh = check[1].startsWith('自');
      if (!sol || zh !== sol[1].startsWith('解')) throw Error('Missing solution for ' + line);
      out.push(`<section class="self-check"><strong>${zh ? '自测' : 'Check'}</strong><p>${inlineHTML(check[2])}</p><details><summary>${zh ? '查看推导' : 'Show solution'}</summary><p>${inlineHTML(sol[2])}</p></details></section>`);
      i = j + 1;
      continue;
    }
    if (line.startsWith('> ')) {
      const buf = [];
      while (i < lines.length && lines[i].startsWith('> ')) { buf.push(lines[i].slice(2)); i++; }
      out.push(`<blockquote><p>${inlineHTML(buf.join(' '))}</p></blockquote>`);
      continue;
    }

    if (/^\|.*\|$/.test(line.trim()) && i + 1 < lines.length && /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())) {
      const splitRow = r => r.trim().slice(1, -1).split('|').map(c => c.trim());
      const headers = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\|.*\|$/.test(lines[i].trim())) { rows.push(splitRow(lines[i])); i++; }
      out.push(`<table><thead><tr>${headers.map(h => `<th>${inlineHTML(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inlineHTML(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }

    const listMatch = l => {
      const u = l.match(/^(\s*)[-*]\s+(.*)$/);
      if (u) return {indent: u[1].length, ordered: false, text: u[2].trim()};
      const o = l.match(/^(\s*)\d+\.\s+(.*)$/);
      if (o) return {indent: o[1].length, ordered: true, text: o[2].trim()};
      return null;
    };
    const parseList = baseIndent => {
      const first = listMatch(lines[i]);
      const tag = first.ordered ? 'ol' : 'ul';
      const items = [];
      while (i < lines.length) {
        const m = listMatch(lines[i]);
        if (!m || m.indent < baseIndent) break;
        if (m.indent > baseIndent) {
          if (items.length) items[items.length - 1].children.push(parseList(m.indent));
          else break;
          continue;
        }
        if (m.ordered !== first.ordered) break;
        items.push({text: m.text, children: []});
        i++;
        while (i < lines.length) {
          const next = listMatch(lines[i]);
          if (next && next.indent > baseIndent) items[items.length - 1].children.push(parseList(next.indent));
          else break;
        }
      }
      return `<${tag}>${items.map(it => `<li>${inlineHTML(it.text)}${it.children.join('')}</li>`).join('')}</${tag}>`;
    };

    if (listMatch(line)) {
      out.push(parseList(listMatch(line).indent));
      continue;
    }

    const buf = [lines[i].trim()];
    i++;
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) { buf.push(lines[i].trim()); i++; }
    out.push(`<p>${inlineHTML(buf.join(' '))}</p>`);
  }

  const title = toc.find(t => t.level === 1)?.title || '';
  const summary = summarize(source);
  return {title, summary, toc, html: out.join('\n'), text: source};
}
