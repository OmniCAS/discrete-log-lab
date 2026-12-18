// Interactive 4-Layer System Panorama Map (#/map) for Discrete Logarithm & Diffie-Hellman Key Exchange.
import {tr} from './i18n.js';
import {escapeHTML, inlineHTML} from './lib.js';

const EXTRA_MAP_NODES = [];
export function registerMapNode(node) { EXTRA_MAP_NODES.push(node); }

function baseNodes() {
  return [
    {
      id: 'dh-trapdoor', layer: 0, x: 40, y: 38, route: 'all', href: '#/read/dh-and-group-trapdoors',
      zh: 'DH 交换与 DLP/CDH/DDH', en: 'DH & DLP/CDH/DDH',
      descZh: '公开 (g, g^a, g^b) 协商 g^(ab)：安全根基由 DLP ≥ CDH ≥ DDH 三层假设支撑。',
      descEn: 'Publicly exchanges (g^a, g^b) to derive g^(ab); security rests on DLP ≥ CDH ≥ DDH.',
      next: ['duality', 'pohlig', 'bsgs-rho', 'shor2d'],
    },
    {
      id: 'duality', layer: 0, x: 265, y: 38, route: 'sieve', href: '#/read/factoring-dlog-duality',
      zh: '分解–离散对数对偶', en: 'Factoring–DLog Duality',
      descZh: 'RSA 隐藏群阶 φ(N)，DH 公开群阶但隐藏指数；两者在素域共享因子基筛与 L_p[1/3] 渐近墙。',
      descEn: 'RSA hides group order φ(N) while DH hides exponents; both share L_p[1/3] number-field sieves.',
      next: ['ic-nfs', 'shor2d'],
    },
    {
      id: 'group-choice', layer: 0, x: 490, y: 38, route: 'curve', href: '#/read/elliptic-curves-and-pairings',
      zh: '表示刚性：𝔽_p^* vs E(𝔽_p)', en: 'Group Representation: 𝔽_p^* vs E(𝔽_p)',
      descZh: '有限域乘法群拥有整数范数光滑结构；普通椭圆曲线切断光滑提升，迫使攻击退回通用群。',
      descEn: 'Finite fields admit smooth norm lifts; ordinary elliptic curves block factor bases.',
      next: ['ic-nfs', 'ec-rho', 'ec-traps'],
    },
    {
      id: 'bsgs-rho', layer: 1, x: 40, y: 140, route: 'generic', href: '#/algorithm/pollard-rho-dl',
      zh: 'BSGS / Pollard ρ / 袋鼠', en: 'BSGS / Pollard ρ / Kangaroo',
      descZh: '仅凭群运算黑盒碰撞：BSGS 确定性 Θ(√ℓ)，Pollard ρ O(1) 内存并行，Kangaroo 捕获有界区间。',
      descEn: 'Black-box group collision: BSGS Θ(√ℓ), O(1)-space Pollard ρ, and bounded-interval Kangaroo.',
      next: ['shoup-bound', 'ec-rho'],
    },
    {
      id: 'pohlig', layer: 1, x: 265, y: 140, route: 'generic', href: '#/algorithm/pohlig-hellman',
      zh: 'Pohlig–Hellman 子群分解', en: 'Pohlig–Hellman Decomposition',
      descZh: '按群阶素幂因子 ∏ q_i^(e_i) 同态投影并 CRT 拼合，迫使所有现代协议采用安全素数或素数阶子群。',
      descEn: 'Projects onto prime-power subgroups and recombines via CRT; mandates prime-order subgroups.',
      next: ['ffdhe-logjam'],
    },
    {
      id: 'shoup-bound', layer: 1, x: 490, y: 140, route: 'generic', href: '#/read/generic-group-lower-bounds',
      zh: 'Shoup–Nechaev Ω(√ℓ) 紧下界', en: 'Shoup–Nechaev Ω(√ℓ) Lower Bound',
      descZh: '证明任何不利用编码特性的通用群算法至少需要 Ω(√q_max) 次群查询，赋予 256 位 ECC 128 位安全强度。',
      descEn: 'Proves Ω(√q_max) group queries are unavoidable generically, certifying 128-bit security for 256-bit ECC.',
      next: ['ecdhe-pq'],
    },
    {
      id: 'ic-nfs', layer: 2, x: 40, y: 242, route: 'sieve', href: '#/algorithm/nfs-dl',
      zh: '指标演算 → NFS-DL (L_p[1/3])', en: 'Index Calculus → NFS-DL',
      descZh: '从 Gauss 二维有理重构 L_p[1/2] 演进至双侧代数数域筛 L_p[1/3, 1.923]，令 2048 位 FFDHE 仅相当于 ~112 位强度。',
      descEn: 'Evolves from 2D rational Index Calculus L_p[1/2] to NFS-DL L_p[1/3, 1.923].',
      next: ['ffdhe-logjam'],
    },
    {
      id: 'ffs-small', layer: 2, x: 265, y: 242, route: 'sieve', href: '#/algorithm/ffs-quasi-poly',
      zh: '小特征扩域准多项式坍缩', en: 'Small-Char Quasi-Polynomial FFS',
      descZh: 'BGJT / Kleinjung–Wesolowski 度数减半下降将 𝔽_{2^n}^* 降至 n^(O(log n))，彻底淘汰二元扩域配对。',
      descEn: 'Degree-halving descent collapses small-characteristic F_{q^n}^* DLP to n^(O(log n)).',
      next: ['ec-traps'],
    },
    {
      id: 'ec-traps', layer: 2, x: 490, y: 242, route: 'curve', href: '#/algorithm/anomalous-smart',
      zh: '曲线特殊陷门：MOV 与 Smart p-进', en: 'Curve Traps: MOV & Smart p-adic',
      descZh: '低嵌入次数被 Weil/Tate 配对搬回扩域；迹 t=1 反常曲线被 Hensel 提升至 ℤ/p²ℤ 在 O(log³ p) 秒破。',
      descEn: 'Small embedding degrees fall to pairings; trace-1 anomalous curves fall in O(log³ p) via p-adic lifts.',
      next: ['ec-rho'],
    },
    {
      id: 'ffdhe-logjam', layer: 3, x: 40, y: 344, route: 'sieve', href: '#/dh?mode=logjam',
      zh: 'Logjam 预计算摊销与 RFC 7919', en: 'Logjam Precomputation & FFDHE',
      descZh: '固定素数允许攻击者一次性预计算因子基对数表，随后在线毫秒级攻破海量 TLS 会话。',
      descEn: 'Shared DH primes let one NFS-DL precomputation compromise millions of TLS sessions via fast descent.',
      next: ['ecdhe-pq'],
    },
    {
      id: 'ec-rho', layer: 3, x: 265, y: 344, route: 'curve', href: '#/algorithm/ecdlp-rho',
      zh: '安全曲线 ECDLP 与 X25519', en: 'Safe-Curve ECDLP & X25519',
      descZh: '扭曲安全、大素数阶、高嵌入次数与非反常检验，使 Curve25519 稳守经典平方根复杂度墙。',
      descEn: 'Twist-secure, high-embedding-degree curves like Curve25519 enforce full √(πℓ/4) classical security.',
      next: ['ecdhe-pq', 'shor2d'],
    },
    {
      id: 'shor2d', layer: 3, x: 490, y: 344, route: 'quantum', href: '#/algorithm/shor-2d-dlog',
      zh: '量子 2D-Shor / Regev → 后量子混合', en: 'Quantum 2D-Shor → PQ Hybrid',
      descZh: '二维 QFT 干涉脊在量子多项式时间同时瓦解 FFDHE 与 ECDHE，驱动 X25519MLKEM768 混合密钥交换落地。',
      descEn: '2D-QFT ridges break both FFDHE and ECDHE in BQP, driving X25519MLKEM768 hybrid deployment.',
      next: ['ecdhe-pq'],
    },
    {
      id: 'ecdhe-pq', layer: 3, x: 265, y: 426, route: 'quantum', href: '#/read/tls-and-pq-migration',
      zh: 'TLS 1.3 后量子混合演进', en: 'TLS 1.3 Post-Quantum Hybrid KEM',
      descZh: '结合经典 ECDH 成熟证明与格基 ML-KEM 抗量子安全性，实现平滑密码敏捷迁移。',
      descEn: 'Combines classical ECDH hardness with lattice-based ML-KEM against harvest-now-decrypt-later.',
      next: [],
    },
    ...EXTRA_MAP_NODES,
  ];
}

export function systemMapHTML(data, params = new URLSearchParams()) {
  const nodes = baseNodes();
  const activeRoute = params.get('route') || 'all';
  const selectedId = params.get('node') || nodes[0].id;
  const sel = nodes.find(n => n.id === selectedId) || nodes[0];
  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  const layers = [
    tr('第 1 层 · 代数群与单向假设地基', 'Layer 1 · Algebraic Groups & Trapdoor Assumptions'),
    tr('第 2 层 · 通用群碰撞与子群同态层', 'Layer 2 · Generic Group Collision & Subgroup Projection'),
    tr('第 3 层 · 亚指数因子基筛法与曲线特殊陷门层', 'Layer 3 · Subexponential Sieves & Curve Shortcuts'),
    tr('第 4 层 · 协议攻防、量子二维傅里叶与后量子迁移层', 'Layer 4 · Protocol Security, Quantum 2D-QFT & PQ Migration'),
  ];

  const maxY = Math.max(...nodes.map(n => n.y)) + 74;
  const edges = [];
  for (const n of nodes) {
    for (const tid of (n.next || [])) {
      const t = nodeMap.get(tid);
      if (!t) continue;
      const hi = n.id === sel.id || t.id === sel.id;
      edges.push(`<path d="M${n.x + 95} ${n.y + 46} C${n.x + 95} ${(n.y + 46 + t.y) / 2}, ${t.x + 95} ${(n.y + 46 + t.y) / 2}, ${t.x + 95} ${t.y}" fill="none" stroke="${hi ? 'var(--accent)' : 'var(--edge)'}" stroke-width="${hi ? '2.2' : '1.2'}" opacity="${hi ? '0.95' : '0.45'}"/>`);
    }
  }

  const nodeSVGs = nodes.map(n => {
    const match = activeRoute === 'all' || n.route === activeRoute || n.route === 'all';
    const isSel = n.id === sel.id;
    const stroke = n.highlight ? 'var(--accent)' : (isSel ? 'var(--accent-2)' : 'var(--edge)');
    const fill = n.highlight ? 'var(--accent-soft)' : 'var(--bg)';
    return `<g class="map-node${match ? '' : ' is-dimmed'}${isSel ? ' is-selected' : ''}" data-map-node="${escapeHTML(n.id)}" tabindex="0" role="button" aria-label="${escapeHTML(tr(n.zh, n.en))}">
      <rect x="${n.x}" y="${n.y}" width="190" height="46" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${isSel ? '2.6' : '1.4'}"/>
      <text x="${n.x + 95}" y="${n.y + 20}" text-anchor="middle" font-size="11.8" font-weight="700" fill="var(--text)">${escapeHTML(tr(n.zh, n.en))}</text>
      <text x="${n.x + 95}" y="${n.y + 36}" text-anchor="middle" font-size="10.2" fill="var(--muted)">${escapeHTML(n.route.toUpperCase())}</text>
    </g>`;
  }).join('');

  const upstream = nodes.filter(n => (n.next || []).includes(sel.id));
  const downstream = (sel.next || []).map(id => nodeMap.get(id)).filter(Boolean);
  const sister = data.config?.sister || {};

  const routePills = [
    ['all', tr('全部主线', 'All Routes')],
    ['generic', tr('通用群与子群', 'Generic & Subgroup')],
    ['sieve', tr('有限域筛法与 Logjam', 'Field Sieves & Logjam')],
    ['curve', tr('椭圆曲线与特殊陷门', 'Elliptic Curves & Traps')],
    ['quantum', tr('量子 2D-QFT 与后量子', 'Quantum & Post-Quantum')],
  ].map(([k, label]) => `<a class="seg-btn${activeRoute === k ? ' is-active' : ''}" href="#/map?route=${k}&node=${encodeURIComponent(sel.id)}">${escapeHTML(label)}</a>`).join('');

  return `<div class="page">
    <header class="chapter-head">
      <div class="crumbs">${tr('全景知识地图', 'System Architecture Panorama')}</div>
      <h1>${tr('离散对数与密钥交换四层体系导图', 'Discrete Logarithm & Key Exchange 4-Layer System Map')}</h1>
      <p class="chapter-lead">${tr('点击导图任意节点查看上下游依赖并直达对应专著章节、算法推导或交互攻击沙盒。', 'Click any node to inspect upstream/downstream dependencies and jump straight to its chapter, algorithm, or live sandbox.')}</p>
      <div class="view-bar">
        <div class="seg-group">${routePills}</div>
        <div class="actions" style="margin-top:0">
          ${sister.intFac ? `<a class="button secondary" href="${escapeHTML(sister.intFac)}" target="_blank" rel="noopener noreferrer">${tr('对偶站：整数分解实验室 ↗', 'Sister: Integer Factorization Lab ↗')}</a>` : ''}
          ${sister.crypt ? `<a class="button secondary" href="${escapeHTML(sister.crypt)}" target="_blank" rel="noopener noreferrer">${tr('协议站：现代密码学实验室 ↗', 'Sister: Cryptography Lab ↗')}</a>` : ''}
          ${sister.atg ? `<a class="button secondary" href="${escapeHTML(sister.atg)}" target="_blank" rel="noopener noreferrer">${tr('理论站：算术张量几何 ↗', 'Sister: Arithmetic Tensor Geometry ↗')}</a>` : ''}
        </div>
      </div>
    </header>
    <div class="map-layout">
      <div class="map-canvas">
        <svg viewBox="0 0 720 ${maxY}" data-system-map>
          <text x="16" y="24" font-size="11" font-weight="700" fill="var(--accent)">${escapeHTML(layers[0])}</text>
          <line x1="16" y1="106" x2="704" y2="106" stroke="var(--line)" stroke-dasharray="4 4"/>
          <text x="16" y="126" font-size="11" font-weight="700" fill="var(--accent)">${escapeHTML(layers[1])}</text>
          <line x1="16" y1="208" x2="704" y2="208" stroke="var(--line)" stroke-dasharray="4 4"/>
          <text x="16" y="228" font-size="11" font-weight="700" fill="var(--accent)">${escapeHTML(layers[2])}</text>
          <line x1="16" y1="310" x2="704" y2="310" stroke="var(--line)" stroke-dasharray="4 4"/>
          <text x="16" y="330" font-size="11" font-weight="700" fill="var(--accent)">${escapeHTML(layers[3])}</text>
          ${edges.join('')}
          ${nodeSVGs}
        </svg>
      </div>
      <aside class="map-inspector" aria-live="polite">
        <span class="badge status-certified">${escapeHTML(sel.route.toUpperCase())}</span>
        <h2>${escapeHTML(tr(sel.zh, sel.en))}</h2>
        <p>${inlineHTML(tr(sel.descZh, sel.descEn))}</p>
        <div class="actions">
          <a class="button primary" href="${escapeHTML(sel.href)}">${tr('进入对应章节 / 实验 →', 'Open Chapter / Lab →')}</a>
        </div>
        ${upstream.length ? `<h3>${tr('上游前置节点', 'Upstream Prerequisites')}</h3><ul>${upstream.map(u => `<li><a href="#/map?route=${encodeURIComponent(activeRoute)}&node=${encodeURIComponent(u.id)}">${escapeHTML(tr(u.zh, u.en))}</a></li>`).join('')}</ul>` : ''}
        ${downstream.length ? `<h3>${tr('下游推演方向', 'Downstream Consequences')}</h3><ul>${downstream.map(d => `<li><a href="#/map?route=${encodeURIComponent(activeRoute)}&node=${encodeURIComponent(d.id)}">${escapeHTML(tr(d.zh, d.en))}</a></li>`).join('')}</ul>` : ''}
      </aside>
    </div>
  </div>`;
}

export function bindSystemMap(rootEl, activeRoute = 'all') {
  rootEl.querySelectorAll('[data-map-node]').forEach(el => {
    const go = () => { window.location.hash = `#/map?route=${encodeURIComponent(activeRoute)}&node=${encodeURIComponent(el.dataset.mapNode)}`; };
    el.addEventListener('click', go);
    el.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } });
  });
}
