// Asymptotic Complexity Ranking Ladder (#/algorithms?view=complexity) with group filtering, CSV export, and ★ highlight rows.
import {tr} from './i18n.js';
import {escapeHTML, mathHTML} from './lib.js';

export function complexityTableHTML(data, params = new URLSearchParams()) {
  const comp = data.complexity || {title: '', subtitle: '', rows: []};
  const group = params.get('group') || 'all';
  const rows = comp.rows.filter(r => group === 'all' || r.group === group);

  const groupLabels = {
    all: tr('全部群模型', 'All Groups'),
    fp: tr('素数域 𝔽_p^* / 通用群', 'Prime Field 𝔽_p^* / Generic'),
    fqn: tr('小特征扩域 𝔽_{q^n}^*', 'Small-Char 𝔽_{q^n}^*'),
    ec: tr('椭圆曲线 E(𝔽_p)', 'Elliptic Curve E(𝔽_p)'),
    quantum: tr('容错量子 BQP', 'Quantum BQP'),
  };

  const pills = Object.entries(groupLabels).map(([k, label]) =>
    `<a class="seg-btn${group === k ? ' is-active' : ''}" href="#/algorithms?view=complexity&group=${k}">${escapeHTML(label)}</a>`
  ).join('');

  return `<section aria-label="${escapeHTML(comp.title)}">
    <div class="view-bar">
      <div class="seg-group">${pills}</div>
      <button type="button" class="button secondary" id="export-complexity-csv">${tr('导出 CSV 对照表', 'Export CSV')}</button>
    </div>
    <p class="quiet">${escapeHTML(comp.subtitle)}</p>
    <div class="table-scroll">
      <table class="complexity-table">
        <thead>
          <tr>
            <th>${tr('梯队', 'Tier')}</th>
            <th>${tr('算法与代数路线', 'Algorithm & Algebraic Route')}</th>
            <th>${tr('适用群域', 'Group')}</th>
            <th>${tr('渐近时间复杂度', 'Asymptotic Time')}</th>
            <th>${tr('空间复杂度', 'Space')}</th>
            <th>${tr('严格性 / 安全边界模型', 'Model & Boundary')}</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => `<tr class="${r.highlight ? 'row-highlight' : ''}">
            <td><span class="tier-pill">T${escapeHTML(String(r.tier))}</span></td>
            <td>
              ${r.highlight ? `<span class="star-badge">★ ${tr('自研探索', 'Original ATG')}</span>` : ''}
              <a href="#/algorithm/${escapeHTML(r.id)}"><strong>${escapeHTML(r.name)}</strong></a>
            </td>
            <td><span class="badge">${escapeHTML(r.group.toUpperCase())}</span></td>
            <td><span class="math">${mathHTML(r.time)}</span></td>
            <td><span class="math">${mathHTML(r.space)}</span></td>
            <td class="quiet">${escapeHTML(r.model)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </section>`;
}

export function bindComplexityTable(rootEl, data) {
  const btn = rootEl.querySelector('#export-complexity-csv');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const rows = data.complexity?.rows || [];
    const header = ['tier', 'id', 'group', 'highlight', 'name', 'time', 'space', 'model'];
    const csv = [
      header.join(','),
      ...rows.map(r => header.map(k => `"${String(r[k] ?? '').replaceAll('"', '""')}"`).join(',')),
    ].join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'discrete-log-complexity-ladder.csv';
    a.click();
    URL.revokeObjectURL(url);
  });
}
