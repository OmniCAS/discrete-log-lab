// Monograph reader model, Home, Contents, Algorithm Pages, Article Hydration, Lean 4 Cards, and Search.
import {tr} from './i18n.js';
import {escapeHTML, inlineHTML, mathHTML, routeURL, githubBlobURL} from './lib.js';
import {heroDiagramSVG, figureHTML, miniDiagramSVG, algorithmDiagramHTML} from './diagrams.js';
import {complexityTableHTML} from './complexity.js';

export function bookModel(data) {
  const chapters = [];
  const parts = (data.book?.parts || []).map((part, pIdx) => {
    const items = (part.chapters || []).map(ch => {
      const href = ch.kind === 'algorithm' ? `#/algorithm/${ch.ref}` : `#/read/${ch.ref}`;
      const entry = {...ch, partId: part.id, partTitle: part.title, partIndex: pIdx, href, index: chapters.length};
      chapters.push(entry);
      return entry;
    });
    return {...part, index: pIdx, chapters: items};
  });
  return {
    title: data.book?.title || '',
    parts,
    chapters,
    part: id => parts.find(p => p.id === id) || null,
    chapter: (kind, ref) => chapters.find(c => c.kind === kind && c.ref === ref) || null,
  };
}

export function chapterAt(model, hash) {
  const clean = String(hash || '').replace(/^#/, '').split('?')[0];
  const [, head, id] = clean.split('/');
  if (head === 'algorithm' && id) return model.chapter('algorithm', id);
  if (head === 'read' && id) return model.chapter('article', id);
  return null;
}

function leanCardHTML(data, targetKey) {
  const form = data.formalization;
  if (!form?.items?.length) return '';
  const hits = form.items.filter(it => (it.linkedTargets || []).includes(targetKey));
  if (!hits.length) return '';
  const repo = data.config?.repository || form.repository;
  const branch = data.config?.lean?.defaultBranch || form.ref || 'main';
  const leanDir = data.config?.lean?.dir || form.leanDir || 'lean';

  return `<section class="lean-card" id="lean-card">
    <div class="badges">
      <span class="badge status-proved">Lean 4 (${escapeHTML(form.toolchain || 'v4')})</span>
      <span class="badge status-certified">${tr('初等代数不变量机器核验 (0 sorry)', 'Machine-Checked Elementary Invariant (0 sorry)')}</span>
    </div>
    ${hits.map(item => `
      <h3>${escapeHTML(tr(item.titleZh, item.titleEn))}</h3>
      <p class="quiet">${escapeHTML(tr(item.summaryZh, item.summaryEn))}</p>
      ${(item.lean || []).map(decl => {
        const url = githubBlobURL(repo, branch, `${leanDir}/${decl.file}`, decl.line);
        return `<pre><code>${escapeHTML(decl.statement)}</code></pre>
        <p class="quiet"><a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(decl.name)} (${escapeHTML(decl.file)}#L${decl.line}) ↗</a></p>`;
      }).join('')}
    `).join('')}
  </section>`;
}

export function homeHTML(model, data) {
  const h = data.home || {};
  const sister = data.config?.sister || {};
  const provedCount = data.formalization?.summary?.proved ?? 0;
  const algoCount = (data.algorithms || []).length;
  const probCount = (data.problems || []).length;

  const sisterCards = [];
  if (sister.intFac) {
    sisterCards.push(`<a class="sister-card" href="${escapeHTML(sister.intFac)}" target="_blank" rel="noopener noreferrer">
      <div><small>${tr('代数对偶姊妹站', 'Algebraic Dual Sister Site')}</small><h3>${tr('整数分解实验室 ↗', 'Integer Factorization Lab ↗')}</h3>
      <p class="quiet">${tr('隐藏环阶 φ(N) 与素域光滑筛法 L_N[1/3] 的镜像参照系。', 'Hidden ring order φ(N) and the mirror L_N[1/3] number-field sieve landscape.')}</p></div>
    </a>`);
  }
  if (sister.crypt) {
    sisterCards.push(`<a class="sister-card" href="${escapeHTML(sister.crypt)}" target="_blank" rel="noopener noreferrer">
      <div><small>${tr('上层协议与证明站', 'Protocol & Security Reductions')}</small><h3>${tr('现代密码学实验室 ↗', 'Modern Cryptography Lab ↗')}</h3>
      <p class="quiet">${tr('从 CDH / DDH 归约到 ElGamal、Schnorr 签名、TLS 1.3 与 ML-KEM 混合密钥交换。', 'From CDH/DDH reductions to ElGamal, Schnorr, TLS 1.3, and ML-KEM hybrid KEMs.')}</p></div>
    </a>`);
  }
  if (sister.atg) {
    sisterCards.push(`<a class="sister-card" href="${escapeHTML(sister.atg)}" target="_blank" rel="noopener noreferrer">
      <div><small>${tr('统一算术几何基座', 'Unified Arithmetic Tensor Foundation')}</small><h3>${tr('算术张量几何研究库 ↗', 'Arithmetic Tensor Geometry ↗')}</h3>
      <p class="quiet">${tr('Adelic Smith 局部损失、平均宽度定价与模幂张量秩饱和理论总库。', 'Adelic Smith local loss, mean-width pricing, and modular-exponentiation tensor rank theory.')}</p></div>
    </a>`);
  }

  return `<div class="page home">
    <section class="hero">
      <div>
        <span class="hero-kicker">${escapeHTML(h.kicker || '')}</span>
        <h1>${escapeHTML(h.title || '')}</h1>
        <p class="hero-lead">${inlineHTML(h.lead || '')}</p>
        <div class="badges">
          <span class="badge status-certified">${algoCount} ${tr('核心算法与攻击机制', 'Core Algorithms & Attacks')}</span>
          <span class="badge status-proved">${provedCount} ${tr('条 Lean 4 已证初等不变量', 'Lean 4 Proved Invariants')}</span>
          <span class="badge">${probCount} ${tr('道 5–64 位标准挑战题', '5–64 Bit Benchmarks')}</span>
        </div>
        <div class="actions">
          ${(h.actions || []).map(a => `<a class="button${a.primary ? ' primary' : ''}" href="${escapeHTML(a.href)}">${escapeHTML(a.label)}</a>`).join('')}
        </div>
      </div>
      <div class="hero-fig">${heroDiagramSVG()}</div>
    </section>

    <section class="highlight-grid">
      ${(h.highlights || []).map(item => `<article class="card">
        <h3>${escapeHTML(item.title)}</h3>
        <p class="quiet">${inlineHTML(item.body)}</p>
      </article>`).join('')}
    </section>

    ${sisterCards.length ? `<section aria-label="${escapeHTML(tr('关联知识体系矩阵', 'Connected Knowledge Matrix'))}">
      <h2>${tr('多站联动：单向陷门与密码分析矩阵', 'Connected Sites: Trapdoors & Cryptanalysis Matrix')}</h2>
      <div class="sister-strip">${sisterCards.join('')}</div>
    </section>` : ''}

    <section>
      <h2>${escapeHTML(model.title)}</h2>
      <div class="card-grid">
        ${model.parts.map(part => `<article class="card">
          <span class="badge status-certified">${tr('第', 'Part')} ${part.index + 1} ${tr('部分', '')}</span>
          <h3><a href="#/part/${escapeHTML(part.id)}">${escapeHTML(part.title)}</a></h3>
          <p class="quiet">${escapeHTML(part.intro)}</p>
          <ul>
            ${part.chapters.map(ch => `<li><a href="${escapeHTML(ch.href)}">${escapeHTML(ch.title)}</a></li>`).join('')}
          </ul>
        </article>`).join('')}
      </div>
    </section>
  </div>`;
}

export function contentsHTML(model) {
  return `<div class="page">
    <header class="chapter-head">
      <div class="crumbs">${tr('体系专著目录', 'Monograph Table of Contents')}</div>
      <h1>${escapeHTML(model.title)}</h1>
      <p class="chapter-lead">${tr('按代数假设 → 通用群碰撞 → 有限域亚指数筛法与椭圆曲线 → 量子二维傅里叶与后量子迁移递进展开。', 'Structured progressively from algebraic trapdoors to generic group bounds, subexponential sieves, elliptic-curve shortcuts, and 2D quantum Fourier algorithms.')}</p>
    </header>
    <div class="card-grid">
      ${model.parts.map(part => `<section class="card" id="part-${escapeHTML(part.id)}">
        <h2><a href="#/part/${escapeHTML(part.id)}">${escapeHTML(part.title)}</a></h2>
        <p class="quiet">${escapeHTML(part.intro)}</p>
        <ol>
          ${part.chapters.map(ch => `<li>
            <span class="badge">${ch.kind === 'algorithm' ? tr('算法', 'Algo') : tr('专章', 'Chapter')}</span>
            <a href="${escapeHTML(ch.href)}"><strong>${escapeHTML(ch.title)}</strong></a>
          </li>`).join('')}
        </ol>
      </section>`).join('')}
    </div>
  </div>`;
}

export function partPageHTML(model, partId) {
  const part = model.part(partId);
  if (!part) return null;
  return `<div class="page narrow">
    <header class="chapter-head">
      <div class="crumbs"><a href="#/contents">${tr('知识专著', 'Monograph')}</a></div>
      <h1>${escapeHTML(part.title)}</h1>
      <p class="chapter-lead">${escapeHTML(part.intro)}</p>
    </header>
    <div class="card-grid">
      ${part.chapters.map(ch => `<a class="card-link" href="${escapeHTML(ch.href)}">
        <span class="badge">${ch.kind === 'algorithm' ? tr('算法页', 'Algorithm') : tr('理论专章', 'Chapter')}</span>
        <h3>${escapeHTML(ch.title)}</h3>
      </a>`).join('')}
    </div>
  </div>`;
}

export function algorithmsIndexHTML(data, params = new URLSearchParams()) {
  const view = params.get('view') === 'complexity' ? 'complexity' : 'cards';
  const group = params.get('group') || 'all';
  const algs = (data.algorithms || []).filter(a => group === 'all' || a.group === group);

  const toggle = `<div class="seg-group">
    <a class="seg-btn${view === 'cards' ? ' is-active' : ''}" href="#/algorithms">${tr('算法图谱卡片', 'Algorithm Cards')}</a>
    <a class="seg-btn${view === 'complexity' ? ' is-active' : ''}" href="#/algorithms?view=complexity">${tr('渐近复杂度天梯总表', 'Asymptotic Complexity Ladder')}</a>
  </div>`;

  if (view === 'complexity') {
    return `<div class="page">
      <header class="chapter-head">
        <div class="crumbs">${tr('算法复杂度横向对比', 'Asymptotic Complexity Ranking')}</div>
        <h1>${escapeHTML(data.complexity?.title || tr('离散对数算法复杂度天梯', 'Discrete Logarithm Complexity Ladder'))}</h1>
        <div class="view-bar">${toggle}</div>
      </header>
      ${complexityTableHTML(data, params)}
    </div>`;
  }

  const groupFilters = [
    ['all', tr('全部路线', 'All Families')],
    ['generic', tr('通用群碰撞', 'Generic Group')],
    ['subgroup', tr('子群同态分解', 'Subgroup Decomposition')],
    ['sieve', tr('有限域亚指数筛', 'Finite-Field Sieves')],
    ['elliptic', tr('椭圆曲线与配对', 'Elliptic Curves')],
    ['quantum', tr('量子二维隐子群', 'Quantum 2D-HSP')],
  ];
  if ((data.algorithms || []).some(a => a.group === 'atg')) {
    groupFilters.splice(1, 0, ['atg', tr('★ 算术张量几何自研', '★ Original ATG')]);
  }

  return `<div class="page">
    <header class="chapter-head">
      <div class="crumbs">${tr('核心算法库', 'Core Algorithm Atlas')}</div>
      <h1>${tr('离散对数求解与特殊陷门算法图谱', 'Discrete Logarithm Algorithms & Structural Shortcuts')}</h1>
      <div class="view-bar">
        ${toggle}
        <div class="seg-group">
          ${groupFilters.map(([g, label]) => `<a class="seg-btn${group === g ? ' is-active' : ''}" href="#/algorithms?group=${g}">${escapeHTML(label)}</a>`).join('')}
        </div>
      </div>
    </header>
    <div class="algo-grid">
      ${algs.map(a => `<a class="algo-card${a.highlight ? ' is-highlight' : ''}" href="#/algorithm/${escapeHTML(a.id)}">
        <div>
          <div class="badges">
            ${a.highlight ? `<span class="star-badge">★ ${tr('自研新算法', 'Original ATG')}</span>` : ''}
            <span class="badge">${escapeHTML(a.group)}</span>
            <span class="badge status-proved"><span class="math">${mathHTML(a.complexity)}</span></span>
          </div>
          <h3>${escapeHTML(a.title)}</h3>
          <div class="mini-svg">${miniDiagramSVG(a.id)}</div>
          <p class="quiet">${inlineHTML(a.intuition)}</p>
        </div>
        <div class="quiet" style="margin-top:10px;font-weight:600;color:var(--accent)">${tr('查看推导与步进算例 →', 'Derivation & Worked Steps →')}</div>
      </a>`).join('')}
    </div>
  </div>`;
}

export function algorithmPageHTML(model, data, id) {
  const alg = (data.algorithms || []).find(a => a.id === id);
  if (!alg) return null;
  const chapter = model.chapter('algorithm', id) || {kind: 'algorithm', ref: id, title: alg.title, href: `#/algorithm/${id}`};
  const preset = alg.labPreset || {};
  const labHref = routeURL('/lab', {
    method: preset.method || alg.id,
    p: preset.p || '',
    g: preset.g || '',
    h: preset.h || '',
    order: preset.order || '',
    low: preset.low || '',
    high: preset.high || '',
    problem: preset.problem || '',
  });

  const html = `
    <header class="chapter-head">
      <div class="crumbs"><a href="#/algorithms">${tr('算法与天梯', 'Algorithms')}</a> · ${escapeHTML(chapter.partTitle || '')}</div>
      <h1>${alg.highlight ? `<span class="star-badge">★ ${tr('自研探索', 'Original ATG')}</span> ` : ''}${escapeHTML(alg.title)}</h1>
      <div class="badges">
        <span class="badge status-certified">${tr('时间', 'Time')}: <span class="math">&nbsp;${mathHTML(alg.complexity)}</span></span>
        <span class="badge">${tr('空间', 'Space')}: <span class="math">&nbsp;${mathHTML(alg.space)}</span></span>
        <span class="badge ${alg.deterministic ? 'status-proved' : 'status-stated'}">${alg.deterministic ? tr('确定性算法', 'Deterministic') : tr('随机 / 启发式算法', 'Randomized / Heuristic')}</span>
      </div>
      <p class="chapter-lead">${inlineHTML(alg.intuition)}</p>
    </header>

    ${algorithmDiagramHTML(alg.id)}

    <section id="math">
      <h2>${tr('核心代数不变量与同余方程', 'Core Algebraic Invariant')}</h2>
      <div class="math-display">${mathHTML(alg.math)}</div>
    </section>

    <section id="pseudocode">
      <h2>${tr('标准伪代码', 'Canonical Pseudocode')}</h2>
      <div class="code-box">
        <button type="button" class="copy-btn" data-copy-code>${tr('复制', 'Copy')}</button>
        <pre><code>${escapeHTML(alg.pseudocode)}</code></pre>
      </div>
    </section>

    <section id="steps">
      <h2>${tr('手算级步进算例', 'Step-by-Step Worked Example')}</h2>
      <div class="stepper" data-stepper>
        <div class="stepper-controls">
          <strong class="quiet" data-step-indicator>${tr('步骤', 'Step')} 1 / ${(alg.steps || []).length}</strong>
          <div class="actions" style="margin-top:0">
            <button type="button" class="button secondary" data-step-prev>${tr('← 上一步', '← Prev')}</button>
            <button type="button" class="button secondary" data-step-next>${tr('下一步 →', 'Next →')}</button>
          </div>
        </div>
        <ol class="stepper-list">
          ${(alg.steps || []).map((st, idx) => `<li class="${idx === 0 ? 'is-active' : ''}">${inlineHTML(st)}</li>`).join('')}
        </ol>
      </div>
    </section>

    <section id="applicability">
      <h2>${tr('适用边界与密码学意义', 'Applicability & Cryptographic Impact')}</h2>
      <p>${inlineHTML(alg.applicability)}</p>
      ${preset.p || preset.problem ? `<div class="actions">
        <a class="button primary" href="${escapeHTML(labHref)}">${tr('在双端实验台实跑此算法 →', 'Run This Algorithm in Online Lab →')}</a>
        <a class="button secondary" href="#/algorithms?view=complexity">${tr('在复杂度天梯中查看排位', 'View Position on Complexity Ladder')}</a>
      </div>` : `<div class="actions"><a class="button secondary" href="#/algorithms?view=complexity">${tr('在复杂度天梯中查看排位', 'View Position on Complexity Ladder')}</a></div>`}
    </section>

    ${leanCardHTML(data, `algorithm:${alg.id}`)}

    <section id="sources">
      <h2>${tr('原始文献与标准参考', 'Primary References')}</h2>
      <ul>${(alg.sources || []).map(s => `<li>${escapeHTML(s)}</li>`).join('')}</ul>
    </section>
  `;
  return {chapter, title: alg.title, html};
}

export function articlePageHTML(model, data, id) {
  const art = (data.articles || []).find(a => a.id === id);
  if (!art) return null;
  const chapter = model.chapter('article', id) || {kind: 'article', ref: id, title: art.title, href: `#/read/${id}`};
  const hydrated = art.html.replace(/<div class="figure" data-figure="([^"]+)"><\/div>/g, (_, figId) => figureHTML(figId));
  const h2s = (art.toc || []).filter(t => t.level === 2);

  const tocHTML = h2s.length >= 2 ? `<nav class="toc-inline" aria-label="${escapeHTML(tr('本章小节', 'On this page'))}">
    <strong>${tr('本章导览', 'Chapter Outline')}</strong>
    <ul>${h2s.map(t => `<li><a href="${escapeHTML(routeURL(`/read/${id}`, {section: t.id}))}">${inlineHTML(t.title)}</a></li>`).join('')}</ul>
  </nav>` : '';

  const html = `
    <div class="crumbs"><a href="#/contents">${tr('知识专著', 'Monograph')}</a> · ${escapeHTML(chapter.partTitle || '')}</div>
    ${tocHTML}
    <article class="prose">${hydrated}</article>
    ${leanCardHTML(data, `article:${id}`)}
  `;
  return {chapter, title: art.title, html};
}

export function frame(model, chapter, bodyHTML) {
  const idx = chapter?.index ?? -1;
  const prev = idx > 0 ? model.chapters[idx - 1] : null;
  const next = idx >= 0 && idx < model.chapters.length - 1 ? model.chapters[idx + 1] : null;

  return `<div class="book-frame">
    <aside class="book-sidebar" aria-label="${escapeHTML(tr('专著目录导航', 'Book Navigation'))}">
      ${model.parts.map(part => `<div class="sidebar-part">
        <div class="sidebar-part-title">${escapeHTML(part.title)}</div>
        <ul class="sidebar-links">
          ${part.chapters.map(ch => `<li><a href="${escapeHTML(ch.href)}"${ch.href === chapter?.href ? ' aria-current="page"' : ''}>${escapeHTML(ch.title)}</a></li>`).join('')}
        </ul>
      </div>`).join('')}
    </aside>
    <div class="book-body">
      ${bodyHTML}
      <nav class="chapter-pager" aria-label="${escapeHTML(tr('前后章节', 'Chapter Pager'))}">
        ${prev ? `<a class="pager-link prev" href="${escapeHTML(prev.href)}"><small>${tr('← 上一章', '← Previous')}</small><strong>${escapeHTML(prev.title)}</strong></a>` : '<span></span>'}
        ${next ? `<a class="pager-link next" href="${escapeHTML(next.href)}"><small>${tr('下一章 →', 'Next →')}</small><strong>${escapeHTML(next.title)}</strong></a>` : '<span></span>'}
      </nav>
    </div>
  </div>`;
}

export function searchHTML(data, query = '') {
  const q = query.trim().toLowerCase();
  const hits = [];
  if (q) {
    for (const alg of (data.algorithms || [])) {
      const hay = `${alg.id} ${alg.title} ${alg.intuition} ${alg.applicability} ${(alg.sources || []).join(' ')}`.toLowerCase();
      if (hay.includes(q)) hits.push({badge: tr('算法', 'Algorithm'), title: alg.title, summary: alg.intuition, href: `#/algorithm/${alg.id}`});
    }
    for (const art of (data.articles || [])) {
      const hay = `${art.id} ${art.title} ${art.summary} ${art.text || ''}`.toLowerCase();
      if (hay.includes(q)) hits.push({badge: tr('专章', 'Chapter'), title: art.title, summary: art.summary, href: `#/read/${art.id}`});
    }
    for (const pr of (data.problems || [])) {
      const t = tr(pr.titleZh, pr.titleEn);
      const n = tr(pr.noteZh, pr.noteEn);
      if (`${pr.id} ${t} ${n} ${pr.p}`.toLowerCase().includes(q)) {
        hits.push({badge: `${pr.bits}b`, title: t, summary: n, href: `#/lab?problem=${pr.id}`});
      }
    }
  }
  return `<div class="page narrow">
    <header class="chapter-head">
      <div class="crumbs">${tr('全站检索', 'Full-Site Search')}</div>
      <h1>${q ? `${tr('搜索', 'Search')}: “${escapeHTML(query)}” (${hits.length})` : tr('输入关键词检索算法、定理或挑战题', 'Search Algorithms, Theorems, or Benchmarks')}</h1>
    </header>
    <div class="card-grid">
      ${hits.map(h => `<a class="card-link" href="${escapeHTML(h.href)}">
        <span class="badge">${escapeHTML(h.badge)}</span>
        <h3>${escapeHTML(h.title)}</h3>
        <p>${inlineHTML(h.summary)}</p>
      </a>`).join('')}
    </div>
  </div>`;
}
