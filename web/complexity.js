// Asymptotic Complexity Ranking Ladder + Measured Performance Benchmark Master Table (#/algorithms?view=complexity).
import {tr, isEn} from './i18n.js';
import {escapeHTML, mathHTML} from './lib.js';

function fmtMs(ms) {
  if (ms == null) return '—';
  if (ms < 1) return `${(ms * 1000).toFixed(0)} µs`;
  if (ms < 100) return `${ms.toFixed(2)} ms`;
  return `${ms.toFixed(1)} ms`;
}

function fmtOps(ops) {
  if (ops == null) return '';
  if (ops >= 1e6) return `${(ops / 1e6).toFixed(2)}M ops`;
  if (ops >= 1e3) return `${(ops / 1e3).toFixed(1)}k ops`;
  return `${ops} ops`;
}

function benchmarkMasterHTML(benchmarks, group) {
  if (!benchmarks || !benchmarks.bandMeta || !benchmarks.methodOrder) return '';
  const bands = benchmarks.bandMeta.filter(b => group === 'all' || b.group === group);
  const methods = benchmarks.methodOrder.filter(m =>
    group === 'all' || m.group === 'all' || m.group === group ||
    bands.some(b => benchmarks.bands?.[b.id]?.[m.id])
  );
  if (!bands.length || !methods.length) return '';

  const winners = {};
  for (const b of bands) {
    const entries = Object.entries(benchmarks.bands?.[b.id] || {})
      .filter(([, v]) => v && v.ok > 0 && v.medianMs != null);
    if (entries.length) {
      entries.sort((a, c) => a[1].medianMs - c[1].medianMs);
      winners[b.id] = entries[0][0];
    }
  }

  return `<section class="benchmark-master" aria-label="${tr('常见算法多尺度性能实测总表', 'Measured Performance Comparison Table')}" style="margin-top:2.2rem">
    <div class="view-bar">
      <div>
        <h2 style="margin:0 0 0.25rem">${tr('常见算法性能实测对照总表', 'Measured Performance Benchmark Master Table')}</h2>
        <p class="quiet" style="margin:0">
          ${tr(
            `实测环境：${benchmarks.host}（Python ${benchmarks.python}，测于 ${benchmarks.measuredAt.slice(0, 10)}）。单元格展示中位耗时与群运算次数，★ 标出该测试组最快完成者，“超预算”表示超过统一预算上限。`,
            `Measured on ${benchmarks.host} (Python ${benchmarks.python}, ${benchmarks.measuredAt.slice(0, 10)}). Cells report median runtime and group operations; ★ marks the fastest verified solver in each band.`
          )}
        </p>
      </div>
      <button type="button" class="button secondary" id="export-benchmark-csv">${tr('导出实测 CSV', 'Export Benchmarks CSV')}</button>
    </div>
    <div class="table-scroll" style="margin-top:0.85rem">
      <table class="complexity-table">
        <thead>
          <tr>
            <th>${tr('算法', 'Algorithm')}</th>
            <th>${tr('渐近时间', 'Asymptotic Time')}</th>
            ${bands.map(b => `<th>${escapeHTML(isEn() ? b.en : b.zh)}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${methods.map(m => `<tr class="${m.highlight ? 'row-highlight' : ''}">
            <td>
              ${m.highlight ? `<span class="star-badge">★ ${tr('自研', 'Original')}</span> ` : ''}
              <a href="#/algorithm/${escapeHTML(m.id)}"><strong>${escapeHTML(isEn() ? m.en : m.zh)}</strong></a>
            </td>
            <td><span class="math">${mathHTML(m.complexity)}</span></td>
            ${bands.map(b => {
              const cell = benchmarks.bands?.[b.id]?.[m.id];
              if (!cell) return '<td class="quiet">—</td>';
              if (!cell.ok || cell.medianMs == null) {
                return `<td class="quiet">${tr('超预算', 'Budget')}</td>`;
              }
              const isWin = winners[b.id] === m.id;
              return `<td${isWin ? ' style="font-weight:700"' : ''}>${isWin ? '★ ' : ''}${escapeHTML(fmtMs(cell.medianMs))}<br><small class="quiet">${escapeHTML(fmtOps(cell.medianOps))}</small></td>`;
            }).join('')}
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </section>`;
}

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
      <button type="button" class="button secondary" id="export-complexity-csv">${tr('导出复杂度 CSV', 'Export Complexity CSV')}</button>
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
              ${r.highlight ? `<span class="star-badge">★ ${tr('自研探索', 'Original')}</span> ` : ''}
              <a href="${escapeHTML(r.href || ('#/algorithm/' + r.id))}"><strong>${escapeHTML(r.name)}</strong></a>
            </td>
            <td><span class="badge">${escapeHTML(r.group.toUpperCase())}</span></td>
            <td><span class="math">${mathHTML(r.time)}</span></td>
            <td><span class="math">${mathHTML(r.space)}</span></td>
            <td class="quiet">${escapeHTML(r.model)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </section>
  ${benchmarkMasterHTML(data.benchmarks, group)}`;
}

export function bindComplexityTable(rootEl, data) {
  const btn = rootEl.querySelector('#export-complexity-csv');
  if (btn) {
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
  const bbtn = rootEl.querySelector('#export-benchmark-csv');
  if (bbtn && data.benchmarks) {
    bbtn.addEventListener('click', () => {
      const bm = data.benchmarks;
      const header = ['method_id', 'method_name', 'band_id', 'band_name', 'ok', 'runs', 'median_ms', 'median_ops'];
      const lines = [header.join(',')];
      for (const m of bm.methodOrder || []) {
        for (const b of bm.bandMeta || []) {
          const cell = bm.bands?.[b.id]?.[m.id];
          if (!cell) continue;
          const row = [m.id, isEn() ? m.en : m.zh, b.id, isEn() ? b.en : b.zh, cell.ok, cell.runs, cell.medianMs ?? '', cell.medianOps ?? ''];
          lines.push(row.map(v => `"${String(v).replaceAll('"', '""')}"`).join(','));
        }
      }
      const blob = new Blob([lines.join('\n')], {type: 'text/csv;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'discrete-log-benchmarks.csv';
      a.click();
      URL.revokeObjectURL(url);
    });
  }
}
