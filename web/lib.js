// Shared pure utilities: HTML escaping, hash routing, search matching, math typesetting, GitHub links.
export const escapeHTML = value =>
  String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

export function routeURL(route = '/', params = {}) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== '' && v !== null && v !== undefined) q.set(k, String(v));
  }
  return `#${route.startsWith('/') ? route : `/${route}`}${q.size ? `?${q}` : ''}`;
}

export function parseRoute(hash) {
  const raw = (hash || '#/').replace(/^#/, '');
  const i = raw.indexOf('?');
  return {path: i < 0 ? raw : raw.slice(0, i), params: new URLSearchParams(i < 0 ? '' : raw.slice(i + 1))};
}

export function searchMatch(item, q) {
  if (!q || !q.trim()) return true;
  const hay = JSON.stringify(item).toLowerCase();
  return q.trim().toLowerCase().split(/\s+/).every(word => hay.includes(word));
}

// Roman-text guards: \mathrm{..}, \operatorname{..} and \text{..} are wrapped in private-use markers so that
// the per-letter italicizer below leaves short names (tow, rad, val, soft, diag, conv) upright.
// Structured fraction/root markers are expanded to CSS stacked spans after HTML escaping.
const RM_OPEN = '\uE000', RM_CLOSE = '\uE001';
const FRAC_OPEN = '\uE002', FRAC_SEP = '\uE003', FRAC_CLOSE = '\uE004';
const SQRT_OPEN = '\uE005', SQRT_CLOSE = '\uE006';
const BINOM_OPEN = '\uE007', BINOM_SEP = '\uE008', BINOM_CLOSE = '\uE009';

// Symbol-level macros (no arguments, or arguments that never nest).
const MACROS = [
  [/\\begin\{cases\}([\s\S]*?)\\end\{cases\}/g, (_, body) => '{ ' + body.replace(/\\\\/g, '; ').replace(/&/g, ' ').trim() + ' }'],
  [/\\(?:quad|qquad)\b/g, '  '],
  [/\\(?:left|right|big|Big|bigg|Bigg)(?![A-Za-z])/g, ''],
  [/\\bmod(?![A-Za-z])/g, ' mod '],
  [/\\lfloor/g, '⌊'], [/\\rfloor/g, '⌋'],
  [/\\lceil/g, '⌈'], [/\\rceil/g, '⌉'],
  [/\\langle(?![A-Za-z])\s*/g, '⟨'], [/\s*\\rangle(?![A-Za-z])/g, '⟩'],
  [/\\(?:\||lVert(?![A-Za-z])|rVert(?![A-Za-z])|parallel(?![A-Za-z]))/g, '‖'],
  [/\\bigoplus(?![A-Za-z])/g, '⨁'], [/\\bigotimes(?![A-Za-z])/g, '⨂'],
  [/\\oplus/g, '⊕'], [/\\otimes/g, '⊗'],
  [/\\implies/g, '⇒'], [/\\Rightarrow/g, '⇒'], [/\\iff(?![A-Za-z])/g, '⟺'], [/\\Leftrightarrow(?![A-Za-z])/g, '⟺'],
  [/\\leftarrow/g, '←'], [/\\mapsto(?![A-Za-z])/g, '↦'],
  [/\\hookrightarrow(?![A-Za-z])/g, '↪'], [/\\to(?![A-Za-z])/g, '→'],
  [/\\forall(?![A-Za-z])/g, '∀'], [/\\exists(?![A-Za-z])/g, '∃'],
  [/\\land(?![A-Za-z])/g, '∧'], [/\\lor(?![A-Za-z])/g, '∨'],
  [/\\alpha(?![A-Za-z])/g, 'α'], [/\\beta(?![A-Za-z])/g, 'β'], [/\\gamma(?![A-Za-z])/g, 'γ'],
  [/\\delta(?![A-Za-z])/g, 'δ'], [/\\(?:var)?epsilon(?![A-Za-z])/g, 'ε'], [/\\lambda(?![A-Za-z])/g, 'λ'],
  [/\\mu(?![A-Za-z])/g, 'μ'], [/\\nu(?![A-Za-z])/g, 'ν'], [/\\pi(?![A-Za-z])/g, 'π'], [/\\rho(?![A-Za-z])/g, 'ρ'],
  [/\\sigma(?![A-Za-z])/g, 'σ'], [/\\(?:var)?phi(?![A-Za-z])/g, 'φ'], [/\\omega(?![A-Za-z])/g, 'ω'],
  [/\\(?:var)?theta(?![A-Za-z])/g, 'θ'], [/\\eta(?![A-Za-z])/g, 'η'], [/\\zeta(?![A-Za-z])/g, 'ζ'],
  [/\\xi(?![A-Za-z])/g, 'ξ'], [/\\tau(?![A-Za-z])/g, 'τ'], [/\\chi(?![A-Za-z])/g, 'χ'], [/\\psi(?![A-Za-z])/g, 'ψ'],
  [/\\kappa(?![A-Za-z])/g, 'κ'], [/\\ell(?![A-Za-z])/g, 'ℓ'],
  [/\\Delta(?![A-Za-z])/g, 'Δ'], [/\\Gamma(?![A-Za-z])/g, 'Γ'], [/\\Lambda(?![A-Za-z])/g, 'Λ'],
  [/\\Theta(?![A-Za-z])/g, 'Θ'], [/\\Phi(?![A-Za-z])/g, 'Φ'], [/\\Psi(?![A-Za-z])/g, 'Ψ'],
  [/\\Pi(?![A-Za-z])/g, 'Π'], [/\\Sigma(?![A-Za-z])/g, 'Σ'], [/\\Omega(?![A-Za-z])/g, 'Ω'],
  [/\\partial(?![A-Za-z])\s*/g, '∂'], [/\\varnothing(?![A-Za-z])/g, '∅'], [/\\setminus(?![A-Za-z])/g, '∖'],
  [/\\cup(?![A-Za-z])/g, '∪'], [/\\cap(?![A-Za-z])/g, '∩'], [/\\pm(?![A-Za-z])/g, '±'],
  [/\\(?:operatorname|mathrm|text)\s*\{([^{}]*)\}/g, `${RM_OPEN}$1${RM_CLOSE}`],
  [/\\mathbb\s*\{?Z\}?/g, 'ℤ'], [/\\mathbb\s*\{?Q\}?/g, 'ℚ'], [/\\mathbb\s*\{?R\}?/g, 'ℝ'],
  [/\\mathbb\s*\{?C\}?/g, 'ℂ'], [/\\mathbb\s*\{?F\}?/g, '𝔽'], [/\\mathbb\s*\{?N\}?/g, 'ℕ'],
  [/\\mathbb\s*\{?E\}?/g, '𝔼'], [/\\mathbb\s*\{?P\}?/g, 'ℙ'],
  [/\\mathcal\s*\{?([A-Z])\}?/g, (_, ch) => ({
    A: '𝒜', B: 'ℬ', C: '𝒞', D: '𝒟', E: 'ℰ', F: 'ℱ', G: '𝒢', H: 'ℋ', I: 'ℐ', J: '𝒥',
    K: '𝒦', L: 'ℒ', M: 'ℳ', N: '𝒩', O: '𝒪', P: '𝒫', Q: '𝒬', R: 'ℛ', S: '𝒮', T: '𝒯',
    U: '𝒰', V: '𝒱', W: '𝒲', X: '𝒳', Y: '𝒴', Z: '𝒵',
  }[ch] || ch)],
  [/\\#/g, '#'],
  [/\\not\s*\\equiv(?![A-Za-z])/g, '≢'], [/\\notin(?![A-Za-z])/g, '∉'], [/\\not\s*\\in(?![A-Za-z])/g, '∉'],
  [/\\propto(?![A-Za-z])/g, '∝'], [/\\perp(?![A-Za-z])/g, '⊥'], [/\\Pr(?![A-Za-z])/g, 'Pr'],
  [/\\(?:tilde|widetilde)\s*\{([^{}])\}/g, '$1\u0303'], [/\\(?:tilde|widetilde)\s+([A-Za-z])/g, '$1\u0303'],
  [/\\(?:hat|widehat)\s*\{([^{}])\}/g, '$1\u0302'], [/\\(?:hat|widehat)\s+([A-Za-z])/g, '$1\u0302'],
  [/\\(?:bar|overline)\s*\{([^{}])\}/g, '$1\u0304'],
  [/\s*\\pmod\s*\{([^{}]*)\}/g, ' (mod $1)'],
  [/\s*\\pmod\s+(\S+)/g, ' (mod $1)'],
  [/\\sum/g, '∑'], [/\\prod/g, '∏'],
  [/\\(gcd|lcm|ln|log|exp|deg|ord|mod|min|max|liminf|limsup|lim|sup|inf|det|dim|ker)(?![A-Za-z])/g, '$1'],
  [/\\simeq(?![A-Za-z])/g, '≃'], [/\\cong(?![A-Za-z])/g, '≅'], [/\\sim(?![A-Za-z])/g, '∼'], [/\\mid(?![A-Za-z])/g, '∣'], [/\\nmid(?![A-Za-z])/g, '∤'],
  [/\\le(?:q)?(?![A-Za-z])/g, '≤'], [/\\ge(?:q)?(?![A-Za-z])/g, '≥'], [/\\ne(?:q)?(?![A-Za-z])/g, '≠'],
  [/\\cdot(?![A-Za-z])/g, '·'], [/\\times(?![A-Za-z])/g, '×'], [/\\in(?![A-Za-z])/g, '∈'], [/\\infty/g, '∞'],
  [/\\dots(?![A-Za-z])/g, '…'], [/\\ldots(?![A-Za-z])/g, '…'], [/\\cdots(?![A-Za-z])/g, '⋯'],
  [/\\subset(?![A-Za-z])/g, '⊂'], [/\\subseteq(?![A-Za-z])/g, '⊆'],
  [/\\equiv(?![A-Za-z])/g, '≡'], [/\\approx(?![A-Za-z])/g, '≈'], [/\\ll(?![A-Za-z])/g, '≪'], [/\\gg(?![A-Za-z])/g, '≫'],
  [/\\[,;! ]/g, ' '],
];

// Read one balanced {...} group starting at (or after spaces from) index i. Escaped braces \{ \} do not count.
function readGroup(s, i) {
  while (s[i] === ' ') i++;
  if (s[i] !== '{') return null;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === '{') depth++;
    else if (s[j] === '}' && --depth === 0) return [s.slice(i + 1, j), j + 1];
  }
  return null;
}

// Expand \name{..}{..} with balanced (possibly nested) arguments; arguments are expanded recursively first.
function expandCommand(s, name, arity, render) {
  const re = new RegExp(`\\\\${name}(?![A-Za-z])`, 'g');
  let out = '', last = 0, m;
  while ((m = re.exec(s))) {
    const args = [];
    let i = m.index + m[0].length;
    for (let k = 0; k < arity; k++) {
      const group = readGroup(s, i);
      if (!group) break;
      args.push(expandStructured(group[0]));
      i = group[1];
    }
    if (args.length !== arity) continue;
    out += s.slice(last, m.index) + render(...args);
    last = i;
    re.lastIndex = i;
  }
  return out + s.slice(last);
}

function expandStructured(s) {
  s = expandCommand(s, 'd?frac', 2, (top, bottom) => `${FRAC_OPEN}${top.trim()}${FRAC_SEP}${bottom.trim()}${FRAC_CLOSE}`);
  s = expandCommand(s, 'binom', 2, (top, bottom) => `${BINOM_OPEN}${top.trim()}${BINOM_SEP}${bottom.trim()}${BINOM_CLOSE}`);
  s = expandCommand(s, 'sqrt', 1, body => `${SQRT_OPEN}${body.trim()}${SQRT_CLOSE}`);
  return s.replace(/\\sqrt\s*([^\s{\\])/g, `${SQRT_OPEN}$1${SQRT_CLOSE}`);
}

const MATH_NAMES = new Set([
  'ln', 'log', 'exp', 'mod', 'gcd', 'lcm', 'deg', 'ord', 'sin', 'cos', 'tan',
  'det', 'dim', 'ker', 'max', 'min', 'lim', 'sup', 'inf', 'poly', 'rank', 'pmod', 'and', 'or',
  'if', 'for', 'even', 'odd', 'steps', 'res', 'base', 'fastPow', 'bit', 'bits',
]);

export function mathHTML(source) {
  let s = String(source ?? '').trim();
  for (let round = 0, prev; round < 4 && prev !== s; round++) {
    prev = s;
    for (const [pat, rep] of MACROS) s = s.replace(pat, rep);
  }
  s = expandStructured(s).replace(/\\\{/g, '{').replace(/\\\}/g, '}');
  s = escapeHTML(s);
  for (let prev; prev !== s; ) {
    prev = s;
    s = s.replace(/\^\{([^{}]*)\}/g, '<sup>$1</sup>').replace(/_\{([^{}]*)\}/g, '<sub>$1</sub>');
  }
  s = s.replace(/\^([A-Za-z0-9α-ωΑ-Ω∞×*+−′])/g, '<sup>$1</sup>').replace(/_([A-Za-z0-9α-ωΑ-Ω])/g, '<sub>$1</sub>');
  s = s
    .replaceAll(FRAC_OPEN, '<span class="mfrac"><span class="mfrac-num">')
    .replaceAll(FRAC_SEP, '</span><span class="mfrac-sep">/</span><span class="mfrac-den">')
    .replaceAll(FRAC_CLOSE, '</span></span>')
    .replaceAll(SQRT_OPEN, '<span class="msqrt"><span class="msqrt-sign">√</span><span class="msqrt-body">')
    .replaceAll(SQRT_CLOSE, '</span></span>')
    .replaceAll(BINOM_OPEN, '(<span class="mfrac mbinom"><span class="mfrac-num" style="border-bottom:0">')
    .replaceAll(BINOM_SEP, '</span><span class="mfrac-sep">, </span><span class="mfrac-den">')
    .replaceAll(BINOM_CLOSE, '</span></span>)');
  return s
    .split(/(<[^>]+>)/)
    .map(part =>
      part.startsWith('<')
        ? part
        : part.replace(/\uE000[^\uE000\uE001]*\uE001|(?<![A-Za-z&#])[A-Za-z]+(?![A-Za-z;])/g, run =>
            run.startsWith(RM_OPEN)
              ? run
              : run.length === 1 || (/^[a-z]{2,4}$/.test(run) && !MATH_NAMES.has(run))
                ? [...run].map(c => `<i>${c}</i>`).join('')
                : run
          )
    )
    .join('')
    .replace(/[\uE000-\uE009]/g, '');
}

// Inline tokens: $$display$$, $math$, `code`, [text](href), **strong**, *emphasis* (in this order of precedence).
export const INLINE_TOKEN = /(\$\$[^$]+\$\$|\$[^$]+\$|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*|\*[^*\s](?:[^*]*[^*\s])?\*)/;

export function inlineHTML(source) {
  return String(source ?? '')
    .split(INLINE_TOKEN)
    .map(part => {
      if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4)
        return `<span class="math-display">${mathHTML(part.slice(2, -2))}</span>`;
      if (part.startsWith('$') && part.endsWith('$') && part.length > 2)
        return `<span class="math">${mathHTML(part.slice(1, -1))}</span>`;
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2)
        return `<code>${escapeHTML(part.slice(1, -1))}</code>`;
      const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      if (link && /^(?:#\/|https?:\/\/)/.test(link[2])) {
        const ext = link[2].startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : '';
        return `<a href="${escapeHTML(link[2])}"${ext}>${inlineHTML(link[1])}</a>`;
      }
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4)
        return `<strong>${inlineHTML(part.slice(2, -2))}</strong>`;
      if (/^\*[^*\s](?:[^*]*[^*\s])?\*$/.test(part))
        return `<em>${inlineHTML(part.slice(1, -1))}</em>`;
      return escapeHTML(part);
    })
    .join('');
}

export function githubBlobURL(repo, ref, relPath, line) {
  const cleanRepo = String(repo || '').replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '');
  const cleanPath = String(relPath || '').replace(/^\/+/, '');
  return `https://github.com/${cleanRepo}/blob/${ref || 'main'}/${cleanPath}${line ? `#L${line}` : ''}`;
}
