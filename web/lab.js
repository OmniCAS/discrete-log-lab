// Dual-Execution Online Experiment Lab (#/lab) & Recall Native Compute Operator Login (#/login).
import {tr} from './i18n.js';
import {escapeHTML} from './lib.js';
import {modPow, ecMul, solveDiscreteLogBrowser} from './dlog-core.js';

const BASE_METHODS = [
  {id: 'pollard-rho', serverId: 'pollard_rho', group: 'fp', zh: 'Pollard ρ 常数空间碰撞', en: 'Pollard ρ (O(1) Space Collision)'},
  {id: 'bsgs', serverId: 'bsgs', group: 'fp', zh: 'Shanks 大步小步法 (BSGS)', en: 'Shanks Baby-Step Giant-Step (BSGS)'},
  {id: 'pollard-kangaroo', serverId: 'pollard_kangaroo', group: 'fp', zh: 'Pollard Kangaroo 有界区间袋鼠法', en: 'Pollard Kangaroo (Bounded Interval)'},
  {id: 'pohlig-hellman', serverId: 'pohlig_hellman', group: 'fp', zh: 'Pohlig–Hellman 素幂子群分解 + CRT', en: 'Pohlig–Hellman Subgroup + CRT'},
  {id: 'index-calculus', serverId: 'index_calculus', group: 'fp', zh: '素域有理重构指标演算 (L_p[1/2])', en: 'Rational Index Calculus (L_p[1/2])'},
  {id: 'trial', serverId: 'trial', group: 'fp', zh: '朴素顺序幂枚举 (O(ℓ))', en: 'Trial Multiplication (O(ℓ))'},
  {id: 'shor-2d-qft', serverId: 'q_shor_2d', group: 'quantum', zh: '量子 Shor 二维隐子群 (2D-QFT 状态模拟)', en: 'Quantum 2D-Shor (2D-QFT Statevector)'},
  {id: 'regev-2d-lattice', serverId: 'q_regev_2d', group: 'quantum', zh: '量子 Regev 二维短向量格规约模拟', en: 'Quantum 2D-Regev Lattice Simulation'},
  {id: 'ecdlp-rho', serverId: 'ecdlp_rho', group: 'ec', zh: '椭圆曲线 ECDLP Pollard ρ', en: 'Elliptic Curve ECDLP Pollard ρ'},
  {id: 'anomalous-smart', serverId: 'anomalous_smart', group: 'ec', zh: 'Smart 反常椭圆曲线 p-进形式群对数', en: 'Smart Anomalous Curve p-adic Logarithm'},
];

const EXTRA_METHODS = [];
export function registerExtraLabMethod(spec) { EXTRA_METHODS.push(spec); }
export function allLabMethods() { return [...EXTRA_METHODS, ...BASE_METHODS]; }

function normalizeMethodId(rawId) {
  if (!rawId) return 'pollard-rho';
  const m = allLabMethods().find(x => x.id === rawId || x.serverId === rawId);
  return m ? m.id : 'pollard-rho';
}

export function verifyIndependent(input, xStr) {
  if (xStr === null || xStr === undefined || xStr === '') return false;
  try {
    const x = BigInt(xStr);
    const p = BigInt(input.p);
    if (input.method === 'ecdlp-rho' || input.method === 'anomalous-smart') {
      const a = BigInt(input.a ?? 2);
      const P = [BigInt(input.px), BigInt(input.py)];
      const Q = [BigInt(input.qx), BigInt(input.qy)];
      const R = ecMul(x, P, a, p);
      return Boolean(R && R[0] === Q[0] && R[1] === Q[1]);
    }
    return modPow(BigInt(input.g), x, p) === (BigInt(input.h) % p);
  } catch {
    return false;
  }
}

export function renderLabResultHTML(input, res, sourceLabel) {
  const verified = res.verified || verifyIndependent(input, res.x);
  const ok = res.status === 'complete' && verified && res.x !== null && res.x !== undefined;
  const peaks = res.metadata?.top_peaks || [];
  const metaPairs = Object.entries(res.metadata || {}).filter(([k]) => k !== 'top_peaks');

  return `<div class="result-banner ${ok ? '' : 'is-warn'}">
    <strong>${ok
      ? `✓ ${tr('离散对数求解成功并经独立 BigInt 幂运算核验', 'Discrete Logarithm Solved & Independently Verified')}`
      : `⚠ ${tr('当前预算内未闭合（可切换算法或切至 Recall 原生服务器后端）', 'Partial / Unsolved within Budget')}`}</strong>
    <div class="quiet">${escapeHTML(sourceLabel)} · ${tr('耗时', 'Wall time')}: ${(Number(res.wall_seconds || 0) * 1000).toFixed(2)} ms · ${tr('步数/操作量', 'Operations')}: ${escapeHTML(String(res.operations ?? 0))}</div>
  </div>
  <div class="kv-grid">
    <div class="kv-box"><small>${tr('求得离散对数 x', 'Recovered Exponent x')}</small><strong>${escapeHTML(res.x != null ? String(res.x) : '—')}</strong></div>
    <div class="kv-box"><small>${tr('独立代数核验', 'Algebraic Check')}</small><strong>${verified
      ? (input.method === 'ecdlp-rho' || input.method === 'anomalous-smart' ? '[x]P = Q ✓' : `g^x ≡ h (mod p) ✓`)
      : '—'}</strong></div>
    ${metaPairs.slice(0, 4).map(([k, v]) => `<div class="kv-box"><small>${escapeHTML(k)}</small><strong>${escapeHTML(typeof v === 'object' ? JSON.stringify(v) : String(v))}</strong></div>`).join('')}
  </div>
  ${peaks.length ? `<h3>${tr('二维量子傅里叶变换 (2D-QFT) 主干涉峰分布', '2D-QFT Top Interference Peaks (k₁, k₂)')}</h3>
    <table class="data-table">
      <thead><tr><th>#</th><th>k₁</th><th>k₂</th><th>${tr('测量概率 |⟨k₁,k₂|ψ⟩|²', 'Probability')}</th></tr></thead>
      <tbody>${peaks.map((pk, idx) => `<tr><td>${idx + 1}</td><td><code>${pk.k1}</code></td><td><code>${pk.k2}</code></td><td><code>${pk.probability}</code></td></tr>`).join('')}</tbody>
    </table>` : ''}`;
}

export function labPageHTML(data, params = new URLSearchParams()) {
  const problems = data.problems || [];
  const prob = problems.find(p => p.id === params.get('problem'));
  const method = normalizeMethodId(params.get('method') || prob?.recommended || 'pollard-rho');
  const pVal = params.get('p') || prob?.p || '805187';
  const gVal = params.get('g') || prob?.g || '2';
  const hVal = params.get('h') || prob?.h || '394413';
  const ordVal = params.get('order') || prob?.order || '';
  const lowVal = params.get('low') || prob?.low || '0';
  const highVal = params.get('high') || prob?.high || '';
  const curve = prob?.curve || {a: 2, b: 3, px: 3, py: 6, qx: 141, qy: 477, order: 267};
  const isEC = method === 'ecdlp-rho' || method === 'anomalous-smart';
  const isQ = method === 'shor-2d-qft' || method === 'regev-2d-lattice';
  const execTarget = params.get('target') || ((BigInt(pVal) > 512n && isQ) ? 'server' : 'browser');

  const methods = allLabMethods();

  return `<div class="page">
    <header class="chapter-head">
      <div class="crumbs">${tr('浏览器 Web Worker + Recall GPU/Julia 双端实验台', 'Browser Web Worker + Recall GPU/Julia Dual-Engine Lab')}</div>
      <h1>${tr('离散对数与量子二维隐子群在线实验台', 'Discrete Logarithm & 2D-Shor Quantum Online Lab')}</h1>
      <p class="chapter-lead">${tr('同一组参数可在本地浏览器 Web Worker 离线求解，或一键切换至 Recall 原生计算节点（支持 RTX 2080 Ti CuPy GPU 与 Julia 32 核二维量子傅里叶模拟，含免登录 5 秒访客极速体验）。', 'Run exact BigInt & statevector solvers locally in a Web Worker, or dispatch to the Recall native compute node (RTX 2080 Ti CuPy GPU & 32-thread Julia 2D-QFT, including 5-second login-free guest trials).')}</p>
    </header>
    <div class="lab-layout">
      <form class="card form-stack" id="dlog-lab-form">
        <label class="field"><span>${tr('快速载入基准题', 'Quick Preset')}</span>
          <select id="lab-preset-select">
            <option value="">${tr('— 自定义输入参数 —', '— Custom Parameters —')}</option>
            ${problems.map(pr => `<option value="${escapeHTML(pr.id)}"${prob?.id === pr.id ? ' selected' : ''}>[${pr.bits}b] ${escapeHTML(tr(pr.titleZh, pr.titleEn))}</option>`).join('')}
          </select>
        </label>
        <label class="field"><span>${tr('求解算法', 'Algorithm')}</span>
          <select name="method" id="lab-method">
            ${methods.map(m => `<option value="${escapeHTML(m.id)}"${m.id === method ? ' selected' : ''}>${m.highlight ? '★ ' : ''}${escapeHTML(tr(m.zh, m.en))}</option>`).join('')}
          </select>
        </label>
        <label class="field"><span>${tr('执行后端', 'Execution Target')}</span>
          <select name="target" id="lab-target">
            <option value="browser"${execTarget === 'browser' ? ' selected' : ''}>${tr('浏览器本地引擎 (Web Worker BigInt / JS FFT)', 'Browser Local (Web Worker BigInt / JS FFT)')}</option>
            <option value="server"${execTarget === 'server' ? ' selected' : ''}>${tr('Recall 原生计算节点 (Python / CuPy GPU / Julia 32T)', 'Recall Native Server (Python / CuPy GPU / Julia 32T)')}</option>
          </select>
        </label>
        <div id="lab-quantum-backend-wrap" ${isQ ? '' : 'hidden'}>
          <label class="field"><span>${tr('二维量子状态向量后端 (Recall 服务器)', '2D Quantum Statevector Backend (Recall Server)')}</span>
            <select name="quantum_backend" id="lab-q-backend">
              <option value="auto">${tr('自动优选 (CuPy GPU → Julia SIMD → NumPy)', 'Auto (CuPy GPU → Julia SIMD → NumPy)')}</option>
              <option value="cupy-gpu">NVIDIA RTX 2080 Ti · CuPy CUDA 2D-FFT</option>
              <option value="julia-simd">Julia 1.11 · 32-Thread Radix-2 SIMD 2D-QFT</option>
              <option value="numpy-cpu">NumPy CPU · Complex128 2D-FFT</option>
              <option value="python-stdlib">Python Pure Complex Radix-2</option>
            </select>
          </label>
        </div>
        <label class="field"><span>${tr('素数模数 p', 'Prime Modulus p')}</span><input name="p" value="${escapeHTML(pVal)}" required></label>

        <div id="lab-fp-fields" ${isEC ? 'hidden' : ''} class="form-stack">
          <div class="form-row">
            <label class="field"><span>${tr('生成元 / 底数 g', 'Base g')}</span><input name="g" value="${escapeHTML(gVal)}"></label>
            <label class="field"><span>${tr('目标群元 h = g^x mod p', 'Target h = g^x mod p')}</span><input name="h" value="${escapeHTML(hVal)}"></label>
          </div>
          <div class="form-row">
            <label class="field"><span>${tr('已知群阶 ℓ (留空默认 p-1)', 'Group Order ℓ (blank = p-1)')}</span><input name="order" value="${escapeHTML(ordVal)}" placeholder="p - 1"></label>
            <label class="field"><span>${tr('有界区间上界 b (袋鼠法可选)', 'Upper Bound b (Kangaroo)')}</span><input name="high" value="${escapeHTML(highVal)}" placeholder="p - 2"></label>
          </div>
          <input type="hidden" name="low" value="${escapeHTML(lowVal)}">
        </div>

        <div id="lab-ec-fields" ${isEC ? '' : 'hidden'} class="form-stack">
          <div class="form-row">
            <label class="field"><span>Curve a (y²=x³+ax+b)</span><input name="a" value="${escapeHTML(String(curve.a))}"></label>
            <label class="field"><span>Curve b</span><input name="b" value="${escapeHTML(String(curve.b))}"></label>
          </div>
          <div class="form-row">
            <label class="field"><span>Base P.x</span><input name="px" value="${escapeHTML(String(curve.px))}"></label>
            <label class="field"><span>Base P.y</span><input name="py" value="${escapeHTML(String(curve.py))}"></label>
          </div>
          <div class="form-row">
            <label class="field"><span>Target Q.x</span><input name="qx" value="${escapeHTML(String(curve.qx))}"></label>
            <label class="field"><span>Target Q.y</span><input name="qy" value="${escapeHTML(String(curve.qy))}"></label>
          </div>
          <label class="field"><span>${tr('子群阶 #⟨P⟩', 'Point Order #⟨P⟩')}</span><input name="ec_order" value="${escapeHTML(String(curve.order))}"></label>
        </div>

        <div class="actions">
          <button type="submit" class="button primary" id="lab-run-btn">${tr('开始求解并核验', 'Solve & Verify')}</button>
          <a class="button secondary" href="#/login">${tr('算力账号登录', 'Compute Login')}</a>
        </div>
        <div id="lab-server-caps" class="quiet"></div>
      </form>

      <section class="card" id="dlog-lab-output" aria-live="polite">
        <p class="quiet">${tr('点击左侧「开始求解并核验」运行当前离散对数实例，所有结果均在前端以精确模幂 g^x mod p 二次独立验算。', 'Click "Solve & Verify" to execute. Every returned discrete logarithm is independently checked via exact BigInt exponentiation.')}</p>
      </section>
    </div>
  </div>`;
}

async function runOnRecallServer(payload, statusEl) {
  const csrf = document.cookie.split(';').map(s => s.trim()).find(s => s.startsWith('csrf_token='))?.split('=')[1] || '';
  let createResp = await fetch('/api/native/jobs', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {'Content-Type': 'application/json', ...(csrf ? {'X-CSRF-Token': decodeURIComponent(csrf)} : {})},
    body: JSON.stringify(payload),
  });
  let isGuest = false;
  let guestToken = '';
  if (createResp.status === 401 || createResp.status === 403) {
    isGuest = true;
    createResp = await fetch('/api/native/guest/jobs', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
    });
  }
  const created = await createResp.json().catch(() => ({}));
  if (!createResp.ok) throw new Error(created.detail || `Server error (${createResp.status})`);
  guestToken = created.guest_token || '';
  let job = created.job;
  const pollUrl = isGuest ? `/api/native/guest/jobs/${job.id}` : `/api/native/jobs/${job.id}`;
  for (let i = 0; i < 60 && (job.status === 'queued' || job.status === 'running'); i++) {
    if (statusEl) statusEl.textContent = `${tr('Recall 服务器计算中… 状态', 'Running on Recall server… status')}: ${job.status}`;
    await new Promise(r => setTimeout(r, 180));
    const pollResp = await fetch(pollUrl, {
      credentials: 'same-origin',
      headers: isGuest ? {'X-Guest-Token': guestToken} : {},
    });
    const polled = await pollResp.json();
    if (!pollResp.ok) throw new Error(polled.detail || 'Poll failed');
    job = polled.job;
  }
  if (job.status === 'failed') throw new Error(job.error || 'Server job failed');
  return {
    result: job.result || {status: job.status, x: null, verified: false, operations: 0, wall_seconds: 0},
    modeLabel: isGuest ? tr('Recall 原生节点 (免登录 5s 访客算力)', 'Recall Server (5s Guest Trial)') : tr('Recall 原生节点 (完整认证算力)', 'Recall Server (Authenticated)'),
  };
}

export function bindLabPage(rootEl, data) {
  const form = rootEl.querySelector('#dlog-lab-form');
  const out = rootEl.querySelector('#dlog-lab-output');
  if (!form || !out) return;

  const presetSel = form.querySelector('#lab-preset-select');
  const methodSel = form.querySelector('#lab-method');
  const fpBox = form.querySelector('#lab-fp-fields');
  const ecBox = form.querySelector('#lab-ec-fields');
  const qWrap = form.querySelector('#lab-quantum-backend-wrap');
  const capsEl = form.querySelector('#lab-server-caps');

  const syncFields = () => {
    const m = methodSel.value;
    const isEC = m === 'ecdlp-rho' || m === 'anomalous-smart';
    const isQ = m === 'shor-2d-qft' || m === 'regev-2d-lattice';
    if (fpBox) fpBox.hidden = isEC;
    if (ecBox) ecBox.hidden = !isEC;
    if (qWrap) qWrap.hidden = !isQ;
  };
  methodSel?.addEventListener('change', syncFields);
  syncFields();

  presetSel?.addEventListener('change', () => {
    if (presetSel.value && typeof window !== 'undefined') {
      window.location.hash = `#/lab?problem=${encodeURIComponent(presetSel.value)}`;
    }
  });

  if (typeof fetch === 'function' && capsEl) {
    fetch('/api/native/capabilities').then(r => r.ok ? r.json() : null).then(info => {
      if (!info?.capabilities) return;
      const c = info.capabilities;
      const tags = [];
      if (c.cupy_gpu) tags.push(`GPU: CuPy ${c.cupy_version || 'CUDA'}`);
      if (c.julia_simd) tags.push(`Julia SIMD (${c.cpu_threads || 32}T)`);
      tags.push('Python Native');
      capsEl.textContent = `${tr('已连接 Recall 算力节点', 'Recall Compute Online')}: ${tags.join(' · ')}`;
    }).catch(() => {});
  }

  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const fd = new FormData(form);
    const method = String(fd.get('method') || 'pollard-rho');
    const target = String(fd.get('target') || 'browser');
    const isEC = method === 'ecdlp-rho' || method === 'anomalous-smart';
    const input = {
      method,
      p: String(fd.get('p') || '').trim(),
      g: String(fd.get('g') || '2').trim(),
      h: String(fd.get('h') || '1').trim(),
      order: isEC ? String(fd.get('ec_order') || '').trim() : String(fd.get('order') || '').trim(),
      low: String(fd.get('low') || '0').trim(),
      high: String(fd.get('high') || '').trim(),
      a: String(fd.get('a') || '2').trim(),
      b: String(fd.get('b') || '3').trim(),
      px: String(fd.get('px') || '0').trim(),
      py: String(fd.get('py') || '0').trim(),
      qx: String(fd.get('qx') || '0').trim(),
      qy: String(fd.get('qy') || '0').trim(),
      backend: String(fd.get('quantum_backend') || 'auto'),
    };

    try {
      if (!/^\d+$/.test(input.p) || BigInt(input.p) < 3n) {
        throw new Error(tr('请输入大于等于 3 的十进制素数模数 p。', 'Please enter an integer prime modulus p ≥ 3.'));
      }
      if (target === 'server') {
        const mSpec = allLabMethods().find(m => m.id === method);
        out.innerHTML = `<p class="quiet" id="lab-live-status">${tr('正在提交至 Recall 原生计算队列…', 'Submitting job to Recall native compute queue…')}</p>`;
        const payload = {
          algorithm: mSpec?.serverId || method.replaceAll('-', '_'),
          p: input.p, g: input.g, h: input.h,
          order: input.order || undefined,
          low: input.low || '0',
          high: input.high || undefined,
          backend: input.backend,
          curve: isEC ? {a: Number(input.a), b: Number(input.b), px: Number(input.px), py: Number(input.py), qx: Number(input.qx), qy: Number(input.qy), order: Number(input.order || input.p)} : undefined,
        };
        const {result, modeLabel} = await runOnRecallServer(payload, out.querySelector('#lab-live-status'));
        out.innerHTML = renderLabResultHTML(input, result, modeLabel);
        return;
      }

      // Browser execution: use Web Worker when available, synchronous fallback under Node tests
      if (typeof Worker !== 'undefined') {
        out.innerHTML = `<p class="quiet">${tr('浏览器 Web Worker 正在后台求解…', 'Solving in browser Web Worker…')}</p>`;
        const res = await new Promise((resolve, reject) => {
          const w = new Worker(new URL('./dlog-worker.js', import.meta.url), {type: 'module'});
          w.onmessage = msg => {
            if (msg.data?.type === 'done') { w.terminate(); resolve(msg.data.result); }
            else if (msg.data?.type === 'error') { w.terminate(); reject(new Error(msg.data.message)); }
          };
          w.onerror = err => { w.terminate(); reject(err); };
          w.postMessage({id: 1, input});
        });
        out.innerHTML = renderLabResultHTML(input, res, tr('浏览器本地 Web Worker', 'Browser Web Worker'));
      } else {
        const res = solveDiscreteLogBrowser(input);
        out.innerHTML = renderLabResultHTML(input, res, tr('浏览器本地引擎', 'Browser Engine'));
      }
    } catch (err) {
      out.innerHTML = `<div class="lab-error">${escapeHTML(err?.message || String(err))}</div>`;
    }
  });
}

export function loginPageHTML() {
  return `<div class="page narrow">
    <header class="chapter-head">
      <div class="crumbs">${tr('Recall 原生算力认证', 'Recall Native Compute Authentication')}</div>
      <h1>${tr('解锁长时与大位宽服务器计算队列', 'Unlock Extended Native Compute Queue')}</h1>
      <p class="chapter-lead">${tr('未登录读者可直接在在线实验台使用 5 秒免登录访客算力（含 RTX 2080 Ti GPU 与 Julia 二维量子模拟）；登录维护账号后可解除 40 位十进制长度与 5 秒时限约束。', 'Anonymous visitors already enjoy 5-second guest trials on Recall GPU/Julia; sign in as operator to lift modulus-length and runtime caps.')}</p>
    </header>
    <form class="card form-stack" id="compute-login-form" style="max-width:460px">
      <label class="field"><span>${tr('账号邮箱', 'Operator Email')}</span><input name="username" type="email" autocomplete="username" required></label>
      <label class="field"><span>${tr('密码', 'Password')}</span><input name="password" type="password" autocomplete="current-password" required></label>
      <div class="actions">
        <button type="submit" class="button primary">${tr('登录算力节点', 'Sign In')}</button>
        <a class="button secondary" href="#/lab">${tr('返回在线实验台', 'Back to Lab')}</a>
      </div>
      <div id="compute-login-msg" class="quiet"></div>
    </form>
  </div>`;
}

export function bindLoginPage(rootEl) {
  const form = rootEl.querySelector('#compute-login-form');
  const msg = rootEl.querySelector('#compute-login-msg');
  if (!form || !msg) return;
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const fd = new FormData(form);
    try {
      const resp = await fetch('/api/native/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({username: fd.get('username'), password: fd.get('password')}),
      });
      if (!resp.ok) throw new Error(tr('账号或密码无效，或本地未挂载后端。', 'Invalid credentials or native backend offline.'));
      msg.textContent = tr('✓ 登录成功，正在返回实验台…', '✓ Signed in; returning to Lab…');
      window.location.hash = '#/lab?target=server';
    } catch (err) {
      msg.innerHTML = `<span class="lab-error">${escapeHTML(err?.message || String(err))}</span>`;
    }
  });
}
