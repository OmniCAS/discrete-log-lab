// 4-Mode Interactive Diffie-Hellman Handshake & Protocol Attack Sandbox (#/dh).
import {tr} from './i18n.js';
import {escapeHTML} from './lib.js';
import {modPow, factorBigInt, ecMul, solveDiscreteLogBrowser, gauss2dBig, modInv, crtBig, mod} from './dlog-core.js';

const MODES = ['ffdhe', 'subgroup', 'logjam', 'anomalous'];

export function runDhSimulation(mode, values = {}) {
  if (mode === 'ffdhe') {
    const p = BigInt(values.p || '2512351379');
    const g = BigInt(values.g || '2');
    const a = BigInt(values.a || '184920371');
    const b = BigInt(values.b || '902184733');
    if (p < 5n || a <= 0n || b <= 0n) throw new Error(tr('请输入合法的正整数参数 (p ≥ 5, a, b ≥ 1)。', 'Please enter valid positive integers (p ≥ 5, a, b ≥ 1).'));
    const A = modPow(g, a, p);
    const B = modPow(g, b, p);
    const KA = modPow(B, a, p);
    const KB = modPow(A, b, p);
    const bits = p.toString(2).length;
    const rhoOps = 1n << BigInt(Math.max(1, Math.floor(bits / 2)));
    return {
      mode,
      ok: KA === KB,
      p: p.toString(), g: g.toString(), a: a.toString(), b: b.toString(),
      A: A.toString(), B: B.toString(), K: KA.toString(),
      bits,
      eveRhoEstimate: rhoOps.toString(),
    };
  }

  if (mode === 'subgroup') {
    const p = BigInt(values.p || '3221225473'); // 3 * 2^30 + 1
    const g = BigInt(values.g || '5');
    const a = BigInt(values.a || '1948572613');
    const b = BigInt(values.b || '772910485');
    if (p < 5n) throw new Error(tr('素数模数 p 至少为 5。', 'Prime modulus p must be ≥ 5.'));
    const A = modPow(g, a, p);
    const B = modPow(g, b, p);
    const K = modPow(B, a, p);
    const atk = solveDiscreteLogBrowser({method: 'pohlig-hellman', p: p.toString(), g: g.toString(), h: A.toString(), order: (p - 1n).toString()});
    const recoveredA = atk.x ? BigInt(atk.x) : null;
    const forgedK = recoveredA !== null ? modPow(B, recoveredA, p) : null;
    return {
      mode,
      p: p.toString(), g: g.toString(), A: A.toString(), B: B.toString(),
      trueK: K.toString(),
      recoveredA: recoveredA !== null ? recoveredA.toString() : null,
      forgedK: forgedK !== null ? forgedK.toString() : null,
      compromised: forgedK === K,
      wallMs: (atk.wall_seconds * 1000).toFixed(2),
      factors: factorBigInt(p - 1n).map(([q, e]) => `${q}^${e}`).join(' · '),
      trace: atk.trace || [],
    };
  }

  if (mode === 'logjam') {
    // Shared 20-bit safe prime precomputation amortizing 3 independent TLS session handshakes
    const p = BigInt(values.p || '805187');
    const g = BigInt(values.g || '2');
    const s1 = BigInt(values.s1 || '192837');
    const s2 = BigInt(values.s2 || '581024');
    const s3 = BigInt(values.s3 || '739105');
    const h1 = modPow(g, s1, p), h2 = modPow(g, s2, p), h3 = modPow(g, s3, p);
    const t0 = performance.now();
    // Precompute factor base logs mod (p-1) once using our browser index calculus / BSGS verification
    const fb = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n];
    const fbLogs = fb.map(pr => BigInt(solveDiscreteLogBrowser({method: 'bsgs', p: p.toString(), g: g.toString(), h: pr.toString(), order: (p - 1n).toString()}).x));
    const tPre = performance.now() - t0;

    const crackOne = hTarget => {
      const ts = performance.now();
      const half = (p - 1n) / 2n;
      for (let blind = 1n; blind < 25000n; blind++) {
        const w = (hTarget * modPow(g, blind, p)) % p;
        const [[u0, v0]] = gauss2dBig(w, p);
        if (u0 === 0n || v0 === 0n) continue;
        const factorFB = val => {
          let rem = val < 0n ? -val : val;
          const ex = new Array(fb.length).fill(0n);
          for (let i = 0; i < fb.length; i++) {
            while (rem % fb[i] === 0n) { ex[i] += 1n; rem /= fb[i]; }
          }
          return rem === 1n ? ex : null;
        };
        const eu = factorFB(u0), ev = eu ? factorFB(v0) : null;
        if (eu && ev) {
          const sign = ((u0 < 0n) !== (v0 < 0n)) ? half : 0n;
          let acc = sign - blind;
          for (let i = 0; i < fb.length; i++) acc += (eu[i] - ev[i]) * fbLogs[i];
          const cand = mod(acc, p - 1n);
          if (modPow(g, cand, p) === hTarget) {
            return {x: cand.toString(), trials: Number(blind), ms: (performance.now() - ts).toFixed(2)};
          }
        }
      }
      return {x: null, trials: 25000, ms: (performance.now() - ts).toFixed(2)};
    };

    const sessions = [
      {label: 'TLS Session #1', pub: h1.toString(), ...crackOne(h1)},
      {label: 'TLS Session #2', pub: h2.toString(), ...crackOne(h2)},
      {label: 'TLS Session #3', pub: h3.toString(), ...crackOne(h3)},
    ];
    return {
      mode,
      p: p.toString(), g: g.toString(),
      fbTable: fb.map((pr, idx) => ({prime: pr.toString(), log: fbLogs[idx].toString()})),
      precomputeMs: tPre.toFixed(2),
      sessions,
    };
  }

  if (mode === 'anomalous') {
    // Anomalous curve over F_619: y^2 = x^3 + 182x + 553 (#E(F_619) = 619), P = (2, 118)
    const p = 619n, aCurve = 182n, bCurve = 553n;
    const P = [2n, 118n];
    const dA = mod(BigInt(values.da || '471'), p) || 1n;
    const dB = mod(BigInt(values.db || '293'), p) || 2n;
    const QA = ecMul(dA, P, aCurve, p);
    const QB = ecMul(dB, P, aCurve, p);
    const shared = ecMul(dB, QA, aCurve, p);
    const atk = solveDiscreteLogBrowser({
      method: 'anomalous-smart',
      p: p.toString(), a: aCurve.toString(), b: bCurve.toString(),
      px: P[0].toString(), py: P[1].toString(),
      qx: QA[0].toString(), qy: QA[1].toString(),
      order: p.toString(),
    });
    const recDA = atk.x ? BigInt(atk.x) : 0n;
    const forged = ecMul(recDA, QB, aCurve, p);
    return {
      mode,
      curveDesc: 'y² = x³ + 182x + 553 / 𝔽₆₁₉ (#E = 619 = p)',
      QA: `(${QA[0]}, ${QA[1]})`,
      QB: `(${QB[0]}, ${QB[1]})`,
      trueShared: `(${shared[0]}, ${shared[1]})`,
      recoveredDA: atk.x,
      forgedShared: forged ? `(${forged[0]}, ${forged[1]})` : 'O',
      compromised: Boolean(forged && forged[0] === shared[0] && forged[1] === shared[1]),
      pAdicLogP: atk.metadata?.p_adic_log_P,
      pAdicLogQ: atk.metadata?.p_adic_log_Q,
      wallMs: (atk.wall_seconds * 1000).toFixed(3),
    };
  }

  throw new Error('Unknown DH sandbox mode');
}

function renderOutputHTML(res) {
  if (res.mode === 'ffdhe') {
    return `<div class="result-banner">
      <strong>${res.ok ? '✓ ' + tr('安全素数 FFDHE 握手一致性验证通过', 'Safe-Prime FFDHE Handshake Verified') : '✗ Mismatch'}</strong>
      <div class="quiet">${tr('群位宽', 'Modulus size')}: ${res.bits} bits · ${tr('窃听者通用 Pollard ρ 期望步数', 'Eavesdropper Pollard ρ work')} ≈ 2^${Math.floor(res.bits / 2)} (${escapeHTML(res.eveRhoEstimate)} ops)</div>
    </div>
    <div class="protocol-lanes">
      <div class="lane-card">
        <strong>Alice</strong>
        <div class="quiet">a = ${escapeHTML(res.a)}</div>
        <div><code>A = g^a mod p = ${escapeHTML(res.A)}</code></div>
      </div>
      <div class="lane-mid">⇄ (g=${escapeHTML(res.g)}, p=${escapeHTML(res.p)}) ⇄</div>
      <div class="lane-card">
        <strong>Bob</strong>
        <div class="quiet">b = ${escapeHTML(res.b)}</div>
        <div><code>B = g^b mod p = ${escapeHTML(res.B)}</code></div>
      </div>
    </div>
    <div class="kv-grid">
      <div class="kv-box"><small>${tr('双方派生共享群元 K = g^(ab) mod p', 'Derived Shared Secret K = g^(ab) mod p')}</small><strong>${escapeHTML(res.K)}</strong></div>
    </div>`;
  }

  if (res.mode === 'subgroup') {
    return `<div class="result-banner is-warn">
      <strong>${res.compromised ? '⚠ ' + tr('光滑群阶被 Pohlig–Hellman 瞬间击穿！', 'Smooth-Order DH Compromised by Pohlig–Hellman!') : tr('未完成分解', 'Incomplete')}</strong>
      <div class="quiet">p - 1 = ${escapeHTML(res.factors)} · ${tr('总耗时', 'Attack wall time')}: ${escapeHTML(res.wallMs)} ms</div>
    </div>
    <div class="kv-grid">
      <div class="kv-box"><small>${tr('截获公钥 A = g^a mod p', 'Intercepted A = g^a mod p')}</small><strong>${escapeHTML(res.A)}</strong></div>
      <div class="kv-box"><small>${tr('还原私钥 a', 'Recovered Secret a')}</small><strong>${escapeHTML(res.recoveredA || '—')}</strong></div>
      <div class="kv-box"><small>${tr('伪造共享密钥 B^a mod p', 'Forged Shared Key')}</small><strong>${escapeHTML(res.forgedK || '—')} ✓</strong></div>
    </div>
    <h3>${tr('逐素幂子群投影与中国剩余定理（CRT）轨迹', 'Prime-Power Subgroup Residue Trace')}</h3>
    <table class="data-table">
      <thead><tr><th>q^e</th><th>a mod q^e</th></tr></thead>
      <tbody>${res.trace.map(t => `<tr><td><code>${escapeHTML(t.prime)}^${escapeHTML(String(t.exp))}</code></td><td><code>${escapeHTML(t.residue)}</code></td></tr>`).join('')}</tbody>
    </table>`;
  }

  if (res.mode === 'logjam') {
    return `<div class="result-banner is-warn">
      <strong>⚠ ${tr('Logjam 共享素数摊销：1 次预计算连续攻破 3 个独立 TLS 会话', 'Logjam Shared-Prime Amortization: 1 Precomputation Compromises 3 Independent TLS Sessions')}</strong>
      <div class="quiet">${tr('离线因子基对数表耗时', 'Offline factor-base precomputation')}: ${escapeHTML(res.precomputeMs)} ms (${res.fbTable.length} primes)</div>
    </div>
    <p class="quiet">${tr('预计算因子基离散对数表 log_g(p_i) mod (p-1)：', 'Precomputed factor-base discrete logarithms log_g(p_i) mod (p-1):')}
      ${res.fbTable.map(item => `<code>log(${escapeHTML(item.prime)})=${escapeHTML(item.log)}</code>`).join(' ')}
    </p>
    <table class="data-table">
      <thead><tr><th>${tr('TLS 握手会话', 'TLS Handshake')}</th><th>${tr('截获临时公钥 h_i', 'Ephemeral Public h_i')}</th><th>${tr('在线个体下降试探次数', 'Online Descent Trials')}</th><th>${tr('还原临时私钥 x_i', 'Recovered Secret x_i')}</th><th>${tr('在线耗时', 'Online Time')}</th></tr></thead>
      <tbody>
        ${res.sessions.map(s => `<tr><td><strong>${escapeHTML(s.label)}</strong></td><td><code>${escapeHTML(s.pub)}</code></td><td>${escapeHTML(String(s.trials))}</td><td><code>${escapeHTML(s.x || '—')}</code> ✓</td><td>${escapeHTML(s.ms)} ms</td></tr>`).join('')}
      </tbody>
    </table>`;
  }

  return `<div class="result-banner is-warn">
    <strong>${res.compromised ? '⚠ ' + tr('反常椭圆曲线 #E(𝔽_p) = p 被 Smart p-进对数一步除法攻破！', 'Anomalous Curve #E(𝔽_p) = p Broken in One p-adic Division!') : 'Incomplete'}</strong>
    <div class="quiet">${escapeHTML(res.curveDesc)} · ${tr('耗时', 'Elapsed')}: ${escapeHTML(res.wallMs)} ms</div>
  </div>
  <div class="kv-grid">
    <div class="kv-box"><small>Alice Q_A = [d_A]P</small><strong>${escapeHTML(res.QA)}</strong></div>
    <div class="kv-box"><small>λ_p(P̃), λ_p(Q̃_A) mod p</small><strong>${escapeHTML(String(res.pAdicLogP))}, ${escapeHTML(String(res.pAdicLogQ))}</strong></div>
    <div class="kv-box"><small>${tr('还原标量 d_A', 'Recovered Scalar d_A')}</small><strong>${escapeHTML(String(res.recoveredDA))}</strong></div>
    <div class="kv-box"><small>${tr('攻破共享曲线点 [d_A·d_B]P', 'Recovered Shared Point')}</small><strong>${escapeHTML(res.forgedShared)} ✓</strong></div>
  </div>`;
}

export function dhSandboxHTML(params = new URLSearchParams()) {
  const rawMode = params.get('mode');
  const mode = MODES.includes(rawMode) ? rawMode : 'ffdhe';
  const tabs = [
    ['ffdhe', tr('1. 标准安全素数 FFDHE', '1. Safe-Prime FFDHE')],
    ['subgroup', tr('2. 光滑阶 Pohlig–Hellman 秒破', '2. Smooth-Order Subgroup Attack')],
    ['logjam', tr('3. Logjam 固定素数预计算摊销', '3. Logjam Precomputation Amortization')],
    ['anomalous', tr('4. 反常曲线 ECDH p-进击穿', '4. Anomalous ECDH p-adic Attack')],
  ].map(([m, label]) => `<a class="seg-btn${mode === m ? ' is-active' : ''}" href="#/dh?mode=${m}">${escapeHTML(label)}</a>`).join('');

  const initialOut = renderOutputHTML(runDhSimulation(mode));

  return `<div class="page">
    <header class="chapter-head">
      <div class="crumbs">${tr('协议攻防交互沙盒', 'Interactive Protocol & Cryptanalysis Sandbox')}</div>
      <h1>${tr('Diffie–Hellman 密钥交换与四大结构性攻击实演', 'Diffie–Hellman Key Exchange & Structural Attack Sandbox')}</h1>
      <p class="chapter-lead">${tr('全部运算均在浏览器内以精确 BigInt 实时执行：对比安全素数握手的平方根安全墙，以及光滑阶、共享素数预计算、反常曲线三种灾难性参数坍缩。', 'All arithmetic runs live with exact BigInt in your browser: contrast safe-prime FFDHE security against smooth-order, Logjam precomputation, and anomalous-curve collapses.')}</p>
      <div class="seg-group" style="margin-top:12px">${tabs}</div>
    </header>
    <div class="sandbox-grid">
      <form class="card form-stack" id="dh-sandbox-form" data-dh-mode="${escapeHTML(mode)}">
        <div id="dh-fields-ffdhe" ${mode === 'ffdhe' ? '' : 'hidden'}>
          <label class="field"><span>${tr('安全素数模数 p = 2q + 1', 'Safe Prime p = 2q + 1')}</span><input name="p" value="2512351379"></label>
          <label class="field"><span>${tr('生成元 g', 'Generator g')}</span><input name="g" value="2"></label>
          <div class="form-row">
            <label class="field"><span>Alice a</span><input name="a" value="184920371"></label>
            <label class="field"><span>Bob b</span><input name="b" value="902184733"></label>
          </div>
        </div>
        <div id="dh-fields-subgroup" ${mode === 'subgroup' ? '' : 'hidden'}>
          <label class="field"><span>${tr('光滑阶弱素数 p (例: 3·2³⁰ + 1)', 'Smooth-Order Prime p (e.g. 3·2³⁰ + 1)')}</span><input name="p_sub" value="3221225473"></label>
          <label class="field"><span>${tr('底数 g', 'Base g')}</span><input name="g_sub" value="5"></label>
          <div class="form-row">
            <label class="field"><span>Alice a</span><input name="a_sub" value="1948572613"></label>
            <label class="field"><span>Bob b</span><input name="b_sub" value="772910485"></label>
          </div>
        </div>
        <div id="dh-fields-logjam" ${mode === 'logjam' ? '' : 'hidden'}>
          <p class="quiet">${tr('固定 20 位安全素数 p = 805187, g = 2，一次性离线建表后在线攻破任意 3 个 TLS 临时私钥：', 'Fixed 20-bit safe prime p = 805187, g = 2; one offline factor-base table breaks 3 independent TLS secrets:')}</p>
          <label class="field"><span>TLS #1 Secret s₁</span><input name="s1" value="192837"></label>
          <label class="field"><span>TLS #2 Secret s₂</span><input name="s2" value="581024"></label>
          <label class="field"><span>TLS #3 Secret s₃</span><input name="s3" value="739105"></label>
        </div>
        <div id="dh-fields-anomalous" ${mode === 'anomalous' ? '' : 'hidden'}>
          <p class="quiet">${tr('反常椭圆曲线 E(𝔽₆₁₉): y² = x³ + 182x + 553，基点 P = (2, 118)，曲线阶 #E = 619 = p：', 'Anomalous curve E(𝔽₆₁₉): y² = x³ + 182x + 553, base P = (2, 118), order #E = 619 = p:')}</p>
          <div class="form-row">
            <label class="field"><span>Alice Scalar d_A</span><input name="da" value="471"></label>
            <label class="field"><span>Bob Scalar d_B</span><input name="db" value="293"></label>
          </div>
        </div>
        <button type="submit" class="button primary">${tr('实时重算协议与攻击轨迹', 'Recompute Handshake & Attack')}</button>
      </form>
      <section class="card" id="dh-sandbox-output" aria-live="polite">${initialOut}</section>
    </div>
  </div>`;
}

export function bindDhSandbox(rootEl) {
  const form = rootEl.querySelector('#dh-sandbox-form');
  const out = rootEl.querySelector('#dh-sandbox-output');
  if (!form || !out) return;
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const mode = form.dataset.dhMode || 'ffdhe';
    const fd = new FormData(form);
    try {
      const vals = mode === 'subgroup'
        ? {p: fd.get('p_sub'), g: fd.get('g_sub'), a: fd.get('a_sub'), b: fd.get('b_sub')}
        : Object.fromEntries(fd.entries());
      out.innerHTML = renderOutputHTML(runDhSimulation(mode, vals));
    } catch (err) {
      out.innerHTML = `<div class="lab-error">${escapeHTML(err?.message || String(err))}</div>`;
    }
  });
}
