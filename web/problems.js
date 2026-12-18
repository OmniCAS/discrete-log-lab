// Challenge Problem Library & Deterministic Seeded Problem Generator (#/problems).
import {tr} from './i18n.js';
import {escapeHTML, routeURL} from './lib.js';
import {generateSeededProblem} from './dlog-core.js';

export function problemsPageHTML(data, params = new URLSearchParams()) {
  const all = data.problems || [];
  const cat = params.get('category') || 'all';
  const items = all.filter(p => cat === 'all' || p.category === cat);

  const cats = [
    ['all', tr('全部题库', 'All Benchmarks')],
    ['quantum', tr('量子 2D-Shor / GPU', 'Quantum 2D-Shor / GPU')],
    ['safe-prime', tr('安全素数 p = 2q + 1', 'Safe Primes p = 2q + 1')],
    ['bounded-interval', tr('有界区间 / 侧信道泄露', 'Bounded Interval')],
    ['smooth-order', tr('光滑群阶弱参数陷阱', 'Smooth-Order Traps')],
    ['elliptic-curve', tr('椭圆曲线与反常曲线', 'Elliptic & Anomalous Curves')],
  ].map(([k, label]) => `<a class="seg-btn${cat === k ? ' is-active' : ''}" href="#/problems?category=${k}">${escapeHTML(label)}</a>`).join('');

  return `<div class="page">
    <header class="chapter-head">
      <div class="crumbs">${tr('标准评测集与随机生成器', 'Standard Benchmark Suite & Seeded Generator')}</div>
      <h1>${tr('5 位至 64 位离散对数挑战题库', '5-Bit to 64-Bit Discrete Logarithm Challenge Library')}</h1>
      <p class="chapter-lead">${tr('覆盖二维量子傅里叶干涉、安全素数亚指数交叉点、十亿级区间袋鼠捕获、光滑阶陷阱与椭圆曲线反常攻击，一键送入双端实验台实测。', 'Spans 2D-QFT interference, safe-prime subexponential crossovers, 1-billion-span Kangaroo windows, smooth-order traps, and anomalous elliptic curves.')}</p>
      <div class="seg-group" style="margin-top:12px">${cats}</div>
    </header>

    <section class="card" aria-label="${escapeHTML(tr('确定性种子题目生成器', 'Deterministic Seeded Generator'))}">
      <h2 style="margin-top:0">${tr('确定性随机挑战生成器（可复现实验种子）', 'Deterministic Seeded Problem Generator')}</h2>
      <form class="filters" id="problem-gen-form" style="margin-bottom:0">
        <label>${tr('目标模数位长 (14–52 bits)', 'Modulus Bit Length (14–52)')}
          <input type="number" name="bits" min="14" max="52" value="28">
        </label>
        <label>${tr('代数结构类别', 'Algebraic Structure')}
          <select name="category">
            <option value="safe-prime">${tr('安全素数 p = 2q + 1', 'Safe Prime p = 2q + 1')}</option>
            <option value="bounded-interval">${tr('有界侧信道窗口 [a, b]', 'Bounded Window [a, b]')}</option>
            <option value="smooth-order">${tr('B-光滑群阶陷阱', 'Smooth-Order Trap')}</option>
          </select>
        </label>
        <label>${tr('随机种子 Seed', 'Random Seed')}
          <input type="number" name="seed" value="20261218">
        </label>
        <button type="submit" class="button primary">${tr('生成实例', 'Generate Instance')}</button>
      </form>
      <div id="problem-gen-output" style="margin-top:12px"></div>
    </section>

    <div class="card-grid">
      ${items.map(item => {
        const labHref = routeURL('/lab', {problem: item.id});
        return `<article class="card">
          <div class="badges">
            <span class="badge status-certified">${item.bits} bits</span>
            <span class="badge">${escapeHTML(item.category)}</span>
            <span class="badge status-proved">${escapeHTML(item.recommended)}</span>
          </div>
          <h3>${escapeHTML(tr(item.titleZh, item.titleEn))}</h3>
          <p class="quiet">${escapeHTML(tr(item.noteZh, item.noteEn))}</p>
          <p style="font-size:12.5px">
            <code>p = ${escapeHTML(item.p)}</code>
            ${item.curve
              ? ` · <code>E: y²=x³+${item.curve.a}x+${item.curve.b}, P=(${item.curve.px},${item.curve.py}), Q=(${item.curve.qx},${item.curve.qy})</code>`
              : ` · <code>g = ${escapeHTML(item.g)}</code> · <code>h = ${escapeHTML(item.h)}</code>`}
          </p>
          <div class="actions">
            <a class="button primary" href="${escapeHTML(labHref)}">${tr('载入在线实验台 →', 'Load in Online Lab →')}</a>
          </div>
        </article>`;
      }).join('')}
    </div>
  </div>`;
}

export function bindProblemsPage(rootEl) {
  const form = rootEl.querySelector('#problem-gen-form');
  const out = rootEl.querySelector('#problem-gen-output');
  if (!form || !out) return;
  const render = () => {
    const fd = new FormData(form);
    const inst = generateSeededProblem(Number(fd.get('bits') || 28), String(fd.get('category') || 'safe-prime'), String(fd.get('seed') || '20261218'));
    const href = routeURL('/lab', {
      method: inst.recommended,
      p: inst.p, g: inst.g, h: inst.h,
      order: inst.order || '', low: inst.low || '', high: inst.high || '',
    });
    out.innerHTML = `<div class="kv-box" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px">
      <div>
        <code>p = ${escapeHTML(inst.p)}</code> · <code>g = ${escapeHTML(inst.g)}</code> · <code>h = ${escapeHTML(inst.h)}</code>
        ${inst.low ? ` · <code>[${escapeHTML(inst.low)}, ${escapeHTML(inst.high)}]</code>` : ''}
      </div>
      <a class="button primary" href="${escapeHTML(href)}">${tr('送入实验台求解 →', 'Solve in Lab →')}</a>
    </div>`;
  };
  form.addEventListener('submit', ev => { ev.preventDefault(); render(); });
}
