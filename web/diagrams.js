// Custom SVG diagrams for articles, hero banner, and all 12 core discrete-logarithm algorithms.
import {tr} from './i18n.js';
import {escapeHTML} from './lib.js';

const EXTRA_FIGURES = new Map();
const EXTRA_ALGO_DIAGRAMS = new Map();

export function registerExtraFigure(id, fn) { EXTRA_FIGURES.set(id, fn); }
export function registerExtraAlgoDiagram(id, fn) { EXTRA_ALGO_DIAGRAMS.set(id, fn); }

export function heroDiagramSVG() {
  return `<svg viewBox="0 0 520 260" role="img" aria-label="${escapeHTML(tr('离散对数与 Diffie-Hellman 单向陷门示意图', 'Discrete Logarithm & Diffie-Hellman One-Way Trapdoor'))}">
    <rect x="8" y="8" width="504" height="244" rx="12" fill="var(--surface)" stroke="var(--line)"/>
    <text x="24" y="34" font-size="12" font-weight="700" fill="var(--accent)">${tr('正向快速幂 O(log ℓ)', 'Forward Fast Exp O(log ℓ)')}</text>
    <text x="286" y="34" font-size="12" font-weight="700" fill="var(--accent-2)">${tr('逆向离散对数 log_g(h)', 'Inverse Discrete Log log_g(h)')}</text>
    <rect x="24" y="50" width="128" height="62" rx="9" fill="var(--accent-soft)" stroke="var(--accent)"/>
    <text x="88" y="74" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--text)">Alice: a ∈ [1, ℓ)</text>
    <text x="88" y="96" text-anchor="middle" font-size="11.5" font-family="var(--mono)" fill="var(--accent)">A = g^a mod p</text>
    <rect x="24" y="138" width="128" height="62" rx="9" fill="var(--accent-soft)" stroke="var(--accent)"/>
    <text x="88" y="162" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--text)">Bob: b ∈ [1, ℓ)</text>
    <text x="88" y="184" text-anchor="middle" font-size="11.5" font-family="var(--mono)" fill="var(--accent)">B = g^b mod p</text>
    <path d="M154 81 L252 114 M154 169 L252 136" stroke="var(--accent)" stroke-width="2" fill="none"/>
    <circle cx="260" cy="125" r="34" fill="var(--surface-2)" stroke="var(--edge)" stroke-width="1.6"/>
    <text x="260" y="121" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text)">${tr('公开信道', 'Public')}</text>
    <text x="260" y="137" text-anchor="middle" font-size="11" font-family="var(--mono)" fill="var(--muted)">(g, p, A, B)</text>
    <rect x="334" y="50" width="160" height="62" rx="9" fill="var(--surface-2)" stroke="var(--fig-3)"/>
    <text x="414" y="73" text-anchor="middle" font-size="12" font-weight="700" fill="var(--fig-3)">${tr('合法共享密钥', 'Shared Key')}</text>
    <text x="414" y="95" text-anchor="middle" font-size="11.5" font-family="var(--mono)" fill="var(--text)">K = B^a = A^b = g^(ab)</text>
    <rect x="334" y="138" width="160" height="66" rx="9" fill="var(--accent-2-soft)" stroke="var(--accent-2)"/>
    <text x="414" y="159" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent-2)">${tr('攻击面分层', 'Attack Landscape')}</text>
    <text x="414" y="177" text-anchor="middle" font-size="10.8" fill="var(--text)">${tr('通用群 Ω(√ℓ) · 素域 L_p[1/3]', 'Generic Ω(√ℓ) · Sieve L_p[1/3]')}</text>
    <text x="414" y="194" text-anchor="middle" font-size="10.8" fill="var(--text)">${tr('量子 2D-QFT O((log p)³)', 'Quantum 2D-QFT O((log p)³)')}</text>
    <path d="M294 114 L332 84" stroke="var(--fig-3)" stroke-width="1.8"/>
    <path d="M294 136 L332 168" stroke="var(--accent-2)" stroke-width="1.8" stroke-dasharray="4 3"/>
    <text x="260" y="234" text-anchor="middle" font-size="11.5" fill="var(--muted)">${tr('实例 (p=29, g=2)：a=7 ⇒ A=12，b=11 ⇒ B=18 ⇒ K = 18⁷ ≡ 12¹¹ ≡ 21 (mod 29)', 'Example (p=29, g=2): a=7 ⇒ A=12, b=11 ⇒ B=18 ⇒ K = 18⁷ ≡ 12¹¹ ≡ 21 (mod 29)')}</text>
  </svg>`;
}

export function figureHTML(id) {
  if (EXTRA_FIGURES.has(id)) return EXTRA_FIGURES.get(id)();

  if (id === 'dh-trapdoor-flow') {
    return `<figure class="figure">
      ${heroDiagramSVG()}
      <figcaption class="figure-caption">${tr('图 1：Diffie–Hellman 公开交换与 DLP / CDH 逆向计算屏障对比。', 'Figure 1: Diffie–Hellman public exchange versus the DLP / CDH computational barrier.')}</figcaption>
    </figure>`;
  }

  if (id === 'shor-2d-ridge') {
    const pts = [];
    for (let k1 = 0; k1 < 14; k1++) {
      const k2 = (10 * k1) % 14;
      const cx = 310 + k1 * 13;
      const cy = 190 - k2 * 11;
      pts.push(`<circle cx="${cx}" cy="${cy}" r="3.6" fill="var(--fig-3)"/>`);
    }
    return `<figure class="figure">
      <svg viewBox="0 0 520 230" role="img" aria-label="${escapeHTML(tr('二维量子傅里叶干涉脊', '2D-QFT Interference Ridge'))}">
        <rect x="6" y="6" width="508" height="218" rx="10" fill="var(--surface)" stroke="var(--line)"/>
        <text x="122" y="28" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent)">${tr('相位陪集 u + x·v ≡ c (mod ℓ)', 'Coset Fiber u + x·v ≡ c (mod ℓ)')}</text>
        <rect x="28" y="40" width="188" height="156" fill="var(--bg)" stroke="var(--line)"/>
        <line x1="42" y1="62" x2="196" y2="176" stroke="var(--accent)" stroke-width="2.2"/>
        <line x1="68" y1="46" x2="206" y2="148" stroke="var(--accent)" stroke-width="2.2" opacity="0.65"/>
        <line x1="34" y1="96" x2="162" y2="190" stroke="var(--accent)" stroke-width="2.2" opacity="0.65"/>
        <text x="256" y="118" text-anchor="middle" font-size="13" font-weight="700" fill="var(--accent-2)">QFT₂ ⟹</text>
        <text x="396" y="28" text-anchor="middle" font-size="12" font-weight="700" fill="var(--fig-3)">${tr('对偶干涉脊 k₂ ≡ -x·k₁ (mod ℓ)', 'Dual Ridge k₂ ≡ -x·k₁ (mod ℓ)')}</text>
        <rect x="296" y="40" width="194" height="162" fill="var(--bg)" stroke="var(--line)"/>
        ${pts.join('')}
        <text x="260" y="216" text-anchor="middle" font-size="11.5" fill="var(--muted)">${tr('测量任一互素峰 (k₁, k₂) 即可由 x ≡ -k₂·k₁⁻¹ (mod ℓ) 一次解出离散对数', 'Measuring any coprime peak (k₁, k₂) yields x ≡ -k₂·k₁⁻¹ (mod ℓ) directly')}</text>
      </svg>
      <figcaption class="figure-caption">${tr('图 2：Shor 二维隐子群把平行陪集纹变换为正交频率脊 k₂ + x k₁ ≡ 0 (mod ℓ)。', 'Figure 2: 2D-Shor QFT maps parallel coset fibers onto the orthogonal dual ridge k₂ + x k₁ ≡ 0 (mod ℓ).')}</figcaption>
    </figure>`;
  }

  return '';
}

export function miniDiagramSVG(id) {
  if (EXTRA_ALGO_DIAGRAMS.has(id)) {
    const custom = EXTRA_ALGO_DIAGRAMS.get(id)('mini');
    if (custom) return custom;
  }
  const palette = {
    'trial-multiplication': `<path d="M12 34 H188" stroke="var(--edge)" stroke-width="2"/><circle cx="30" cy="34" r="4" fill="var(--fig-1)"/><circle cx="72" cy="34" r="4" fill="var(--fig-1)"/><circle cx="114" cy="34" r="4" fill="var(--fig-1)"/><circle cx="160" cy="34" r="6" fill="var(--fig-2)"/>`,
    'bsgs': `<rect x="24" y="10" width="76" height="40" fill="none" stroke="var(--fig-1)" stroke-width="1.6"/><line x1="24" y1="24" x2="100" y2="24" stroke="var(--line)"/><line x1="24" y1="37" x2="100" y2="37" stroke="var(--line)"/><path d="M116 44 Q145 10 176 28" fill="none" stroke="var(--fig-2)" stroke-width="2"/><circle cx="100" cy="24" r="4.5" fill="var(--fig-2)"/>`,
    'pollard-rho-dl': `<path d="M22 46 C55 46 72 34 88 26 C108 14 148 12 154 28 C160 44 122 48 104 34 C94 26 94 22 104 20" fill="none" stroke="var(--fig-1)" stroke-width="2.2"/><circle cx="102" cy="31" r="5" fill="var(--fig-2)"/>`,
    'pollard-kangaroo': `<line x1="16" y1="44" x2="184" y2="44" stroke="var(--edge)" stroke-width="1.8"/><path d="M34 44 Q52 18 70 44 Q96 14 126 44 Q144 24 162 44" fill="none" stroke="var(--fig-1)" stroke-width="2"/><path d="M82 44 Q104 22 126 44 Q144 24 162 44" fill="none" stroke="var(--fig-2)" stroke-width="2" stroke-dasharray="3 2"/><circle cx="162" cy="44" r="4.5" fill="var(--fig-2)"/>`,
    'pohlig-hellman': `<circle cx="34" cy="28" r="10" fill="var(--accent-soft)" stroke="var(--fig-1)"/><path d="M46 24 L94 12 M46 28 L94 28 M46 32 L94 44" stroke="var(--edge)" stroke-width="1.5"/><rect x="96" y="7" width="32" height="10" rx="3" fill="var(--fig-1)"/><rect x="96" y="23" width="32" height="10" rx="3" fill="var(--fig-3)"/><rect x="96" y="39" width="32" height="10" rx="3" fill="var(--fig-2)"/><path d="M130 12 L166 26 M130 28 L166 28 M130 44 L166 30" stroke="var(--edge)" stroke-width="1.5"/><circle cx="174" cy="28" r="8" fill="var(--fig-2)"/>`,
    'index-calculus': `<rect x="20" y="10" width="52" height="38" rx="4" fill="var(--accent-soft)" stroke="var(--fig-1)"/><text x="46" y="33" text-anchor="middle" font-size="11" font-family="var(--mono)" fill="var(--fig-1)">A·v≡t</text><path d="M78 28 H118" stroke="var(--fig-2)" stroke-width="2"/><rect x="122" y="12" width="58" height="34" rx="4" fill="var(--surface)" stroke="var(--fig-2)"/><text x="151" y="33" text-anchor="middle" font-size="10" font-family="var(--mono)" fill="var(--fig-2)">log FB</text>`,
    'nfs-dl': `<ellipse cx="52" cy="28" rx="30" ry="16" fill="none" stroke="var(--fig-1)" stroke-width="1.8"/><ellipse cx="148" cy="28" rx="30" ry="16" fill="none" stroke="var(--fig-4)" stroke-width="1.8"/><path d="M52 12 Q100 2 148 12 M52 44 Q100 54 148 44" fill="none" stroke="var(--fig-2)" stroke-width="1.6"/>`,
    'ffs-quasi-poly': `<polygon points="100,8 36,48 164,48" fill="none" stroke="var(--fig-3)" stroke-width="1.8"/><line x1="68" y1="28" x2="132" y2="28" stroke="var(--fig-1)" stroke-width="1.6"/><line x1="52" y1="38" x2="148" y2="38" stroke="var(--fig-2)" stroke-width="1.6"/>`,
    'ecdlp-rho': `<path d="M26 28 C26 8 76 8 92 28 C108 48 158 48 174 14" fill="none" stroke="var(--fig-4)" stroke-width="2.2"/><line x1="22" y1="32" x2="178" y2="22" stroke="var(--fig-2)" stroke-width="1.5" stroke-dasharray="3 2"/><circle cx="92" cy="28" r="4.5" fill="var(--fig-1)"/>`,
    'mov-frey-ruck': `<circle cx="52" cy="28" r="16" fill="none" stroke="var(--fig-4)" stroke-width="2"/><path d="M74 28 H124" stroke="var(--fig-2)" stroke-width="2"/><rect x="128" y="12" width="46" height="32" rx="5" fill="none" stroke="var(--fig-1)" stroke-width="2"/><text x="100" y="21" text-anchor="middle" font-size="10" fill="var(--fig-2)">e(P,Q)</text>`,
    'anomalous-smart': `<circle cx="52" cy="36" r="11" fill="none" stroke="var(--fig-2)" stroke-width="2"/><path d="M52 23 V11 H142" fill="none" stroke="var(--fig-3)" stroke-width="2"/><rect x="144" y="7" width="38" height="22" rx="4" fill="var(--accent-soft)" stroke="var(--fig-1)"/><text x="163" y="21" text-anchor="middle" font-size="9.5" font-family="var(--mono)" fill="var(--fig-1)">ℤ/p²</text>`,
    'shor-2d-dlog': `<g stroke="var(--fig-3)" stroke-width="1.8"><circle cx="44" cy="44" r="3" fill="var(--fig-3)"/><circle cx="72" cy="34" r="3" fill="var(--fig-3)"/><circle cx="100" cy="24" r="3.5" fill="var(--fig-2)"/><circle cx="128" cy="14" r="3" fill="var(--fig-3)"/><circle cx="156" cy="40" r="3" fill="var(--fig-3)"/></g>`,
  };
  return `<svg viewBox="0 0 200 56" aria-hidden="true">${palette[id] || palette['bsgs']}</svg>`;
}

export function algorithmDiagramHTML(id) {
  if (EXTRA_ALGO_DIAGRAMS.has(id)) {
    const custom = EXTRA_ALGO_DIAGRAMS.get(id)('full');
    if (custom) return custom;
  }
  const specs = {
    'trial-multiplication': [
      tr('顺序幂轨道 g⁰ → g¹ → … → gˣ = h', 'Sequential Orbit g⁰ → g¹ → … → gˣ = h'),
      tr('每步仅需 1 次模乘、O(1) 空间，耗时随指数 x 线性增长 O(ℓ)。', '1 modular multiply per step in O(1) space; runtime grows linearly O(ℓ).'),
    ],
    'bsgs': [
      tr('二维步长网格：x = i·m + j (m = ⌈√ℓ⌉)', '2D Giant/Baby Grid: x = i·m + j (m = ⌈√ℓ⌉)'),
      tr('小步表存储 g^j (0 ≤ j < m)，大步枚举 h·g^(-im) 直至哈希碰撞，100% 确定性。', 'Baby-step hash table stores g^j; giant steps probe h·g^(-im) deterministically.'),
    ],
    'pollard-rho-dl': [
      tr('三分区伪随机游走 X_{k+1} = f(X_k) 与 ρ 环碰撞', '3-Partition Walk X_{k+1} = f(X_k) & Floyd/DP Collision'),
      tr('碰撞 g^(a_u) h^(b_u) = g^(a_v) h^(b_v) 直接导出 (b_u - b_v)x ≡ a_v - a_u (mod ℓ)，仅占 O(1) 内存。', 'Collision yields linear congruence (b_u - b_v)x ≡ a_v - a_u (mod ℓ) in O(1) memory.'),
    ],
    'pollard-kangaroo': [
      tr('驯服袋鼠 (从 b 起跳) 与野生袋鼠 (从 h 起跳) 同轨汇合', 'Tame Kangaroo (from b) & Wild Kangaroo (from h) Path Merge'),
      tr('共享确定性 2^k 步长表，一旦野生轨迹踩中区分点陷阱即以 2√(b-a) 期望步数捕获指数。', 'Shared power-of-2 jump table merges paths at distinguished traps in E[2√(b-a)] steps.'),
    ],
    'pohlig-hellman': [
      tr('群同态素幂子群投影 ℓ = ∏ q_i^(e_i) → 逐位提升 → CRT 重组', 'Prime-Power Homomorphic Projection → Digit Lift → CRT'),
      tr('安全性完全退化为最大素因子 max q_i 的平方根，光滑阶群在毫秒内彻底崩溃。', 'Hardness collapses to √(max q_i); smooth-order groups break in under a millisecond.'),
    ],
    'index-calculus': [
      tr('随机幂 g^t → Gauss 2D 有理重构 u/v → B-光滑因子基矩阵消元', 'Random g^t → Gauss 2D Rational Lift u/v → Smooth Matrix Solve'),
      tr('利用整数环素分解把群中非线性指数关系转化为模 p-1 稀疏线性方程组，达 L_p[1/2]。', 'Exploits integer smoothness via 2D lattice reduction to reach subexponential L_p[1/2].'),
    ],
    'nfs-dl': [
      tr('有理侧 ℤ 与代数侧 ℤ[α] 双侧理想光滑筛 + Schirokauer 映射', 'Dual Rational/Algebraic Number Field Sieve + Schirokauer Maps'),
      tr('平衡多项式次数 d ≈ (3 ln p / ln ln p)^(1/3)，创下素域最强经典复杂度 L_p[1/3, 1.923]。', 'Balances degree d to achieve L_p[1/3, (64/9)^(1/3)] — fastest classical F_p* solver.'),
    ],
    'ffs-quasi-poly': [
      tr('小特征扩域 𝔽_{q^n} 双线性有理函数消去与度数减半下降树', 'Small-Characteristic Degree-Halving Quasi-Polynomial Descent'),
      tr('PGL₂ 变换把目标多项式分摊至度数 ≤ ⌈d/2⌉ 的子因子，复杂度坍缩为 n^(O(log n))。', 'PGL₂ algebraic splitting halves polynomial degrees recursively to quasi-polynomial time.'),
    ],
    'ecdlp-rho': [
      tr('椭圆曲线点群 E(𝔽_p) 弦切群律与 ±P 等价类 Pollard ρ 游走', 'Elliptic Curve Chord-Tangent Group & ±P Equivalence Walk'),
      tr('缺乏低范数光滑提升使指标演算失效，经典最优攻击锁定在 √(πℓ/4)。', 'Absence of smooth integer lifts blocks Index Calculus, locking classical attacks at √(πℓ/4).'),
    ],
    'mov-frey-ruck': [
      tr('Weil / Tate 双线性配对 e: E[ℓ] × E[ℓ] → μ_ℓ ⊂ 𝔽_{q^k}^*', 'Weil / Tate Pairing Embedding e: E[ℓ] × E[ℓ] → μ_ℓ ⊂ 𝔽_{q^k}^*'),
      tr('当嵌入次数 k 较小时，把曲线点群加法同态搬运进有限扩域并用 NFS-DL 亚指数击穿。', 'Maps small-embedding-degree curves into F_{q^k}^* where subexponential NFS-DL applies.'),
    ],
    'anomalous-smart': [
      tr('反常曲线 #E(𝔽_p) = p → Hensel 提升至 E(ℤ/p²ℤ) → 形式群对数 λ_p', 'Anomalous #E(𝔽_p) = p → Hensel Lift mod p² → Formal Log λ_p'),
      tr('[p]P̃ 落入核 E₁(ℚ_p)，一次模 p 除法 k ≡ λ_p(Q̃)/λ_p(P̃) (mod p) 多项式时间秒破。', '[p]P̃ lands in formal kernel E₁; one mod-p division recovers k in O((log p)³) time.'),
    ],
    'shor-2d-dlog': [
      tr('二维叠加 ∑|u,v⟩|g^u h^v⟩ → QFT_Q⊗QFT_Q → 正交脊 k₂ ≡ -x·k₁ (mod ℓ)', '2D Superposition → QFT_Q⊗QFT_Q → Dual Ridge k₂ ≡ -x·k₁ (mod ℓ)'),
      tr('量子相位干涉同时在 𝔽_p^* 与椭圆曲线 E(𝔽_p) 上以 O((log p)³) 多项式时间瓦解 DLP。', 'Quantum 2D Fourier interference solves both F_p* and ECDLP in polynomial BQP time.'),
    ],
  };
  if (!specs[id]) return '';
  const [headline, caption] = specs[id];
  return `<div class="algo-diagram" id="diagram">
    <svg viewBox="0 0 520 118" role="img" aria-label="${escapeHTML(headline)}">
      <rect x="4" y="4" width="512" height="110" rx="10" fill="var(--surface)" stroke="var(--line)"/>
      <g transform="translate(14, 18) scale(1.15)">${miniDiagramSVG(id).replace(/<\/?svg[^>]*>/g, '')}</g>
      <text x="256" y="46" font-size="13.5" font-weight="700" fill="var(--text)">${escapeHTML(headline)}</text>
      <text x="256" y="74" font-size="12" fill="var(--muted)">${escapeHTML(caption.slice(0, 44))}</text>
      <text x="256" y="94" font-size="12" fill="var(--muted)">${escapeHTML(caption.slice(44))}</text>
    </svg>
  </div>`;
}
