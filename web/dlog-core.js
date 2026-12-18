// Pure-JavaScript exact BigInt & 2D-QFT complex statevector engines for Discrete Logarithm & DH Sandbox.
const EXTRA_SOLVERS = new Map();
export function registerBrowserSolver(id, fn) { EXTRA_SOLVERS.set(id, fn); }

export function mod(a, m) { const r = a % m; return r >= 0n ? r : r + m; }

export function modPow(base, exp, m) {
  if (m === 1n) return 0n;
  let b = mod(base, m), e = exp, res = 1n;
  if (e < 0n) { b = modInv(b, m); e = -e; }
  while (e > 0n) {
    if (e & 1n) res = (res * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }
  return res;
}

export function gcdBig(a, b) {
  let x = a < 0n ? -a : a, y = b < 0n ? -b : b;
  while (y !== 0n) { const t = x % y; x = y; y = t; }
  return x;
}

export function extGcd(a, b) {
  let oldR = a, r = b, oldS = 1n, s = 0n, oldT = 0n, t = 1n;
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
    [oldT, t] = [t, oldT - q * t];
  }
  return [oldR, oldS, oldT];
}

export function modInv(a, m) {
  const [g, x] = extGcd(mod(a, m), m);
  if (g !== 1n) throw new Error(`No modular inverse for ${a} mod ${m}`);
  return mod(x, m);
}

export function isqrtBig(n) {
  if (n < 0n) throw new Error('Negative square root');
  if (n < 2n) return n;
  let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
  while (true) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}

const MR_BASES = [2n, 325n, 9375n, 28178n, 450775n, 9780504n, 1795265022n];
const SMALL_P = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n, 43n, 47n, 53n, 59n, 61n, 67n, 71n, 73n, 79n, 83n, 89n, 97n];

export function isPrimeBig(n) {
  if (n < 2n) return false;
  for (const p of SMALL_P) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }
  let d = n - 1n, s = 0;
  while ((d & 1n) === 0n) { d >>= 1n; s++; }
  for (const a of MR_BASES) {
    const am = a % n;
    if (am === 0n) continue;
    let x = modPow(am, d, n);
    if (x === 1n || x === n - 1n) continue;
    let comp = true;
    for (let r = 1; r < s; r++) {
      x = (x * x) % n;
      if (x === n - 1n) { comp = false; break; }
    }
    if (comp) return false;
  }
  return true;
}

function brentFactor(n, seed = 1n) {
  if (n % 2n === 0n) return 2n;
  let y = 2n, c = (seed % (n - 1n)) + 1n, m = 64n, g = 1n, r = 1n, q = 1n, x = 2n, ys = 2n;
  while (g === 1n) {
    x = y;
    for (let i = 0n; i < r; i++) y = (y * y + c) % n;
    let k = 0n;
    while (k < r && g === 1n) {
      ys = y;
      const lim = m < (r - k) ? m : (r - k);
      for (let i = 0n; i < lim; i++) {
        y = (y * y + c) % n;
        const diff = x > y ? x - y : y - x;
        q = (q * diff) % n;
      }
      g = gcdBig(q, n);
      k += m;
    }
    r <<= 1n;
  }
  if (g === n) {
    while (true) {
      ys = (ys * ys + c) % n;
      const diff = x > ys ? x - ys : ys - x;
      g = gcdBig(diff, n);
      if (g > 1n) break;
    }
  }
  return g;
}

export function factorBigInt(n) {
  let rem = BigInt(n);
  const counts = new Map();
  const add = p => counts.set(p, (counts.get(p) || 0) + 1);
  for (const p of SMALL_P) {
    if (p * p > rem) break;
    while (rem % p === 0n) { add(p); rem /= p; }
  }
  const stack = rem > 1n ? [rem] : [];
  let seed = 1n;
  while (stack.length) {
    const cur = stack.pop();
    if (cur === 1n) continue;
    if (isPrimeBig(cur)) { add(cur); continue; }
    const rt = isqrtBig(cur);
    if (rt * rt === cur) { stack.push(rt, rt); continue; }
    let d = cur;
    while (d === cur) { d = brentFactor(cur, seed); seed += 1n; }
    stack.push(d, cur / d);
  }
  return [...counts.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

export function crtBig(rems, mods) {
  let x = 0n, M = 1n;
  for (let i = 0; i < rems.length; i++) {
    const r = mod(rems[i], mods[i]), m = mods[i];
    if (M === 1n) { x = r; M = m; continue; }
    const g = gcdBig(M, m);
    const mSub = m / g;
    const inv = modInv(M / g, mSub);
    const step = mod(((r - x) / g) * inv, mSub);
    x = x + M * step;
    M *= mSub;
    x = mod(x, M);
  }
  return [x, M];
}

export function solveLinearCongruenceBig(a, b, m) {
  const A = mod(a, m), B = mod(b, m);
  const g = gcdBig(A, m);
  if (B % g !== 0n || g > 2048n) return [];
  const a1 = A / g, b1 = B / g, m1 = m / g;
  const x0 = (b1 * modInv(a1, m1)) % m1;
  const out = [];
  for (let k = 0n; k < g; k++) out.push((x0 + k * m1) % m);
  return out;
}

export function gauss2dBig(w, p) {
  let u0 = p, v0 = 0n, u1 = mod(w, p), v1 = 1n;
  if (u1 === 0n) return [[0n, 1n], [p, 0n]];
  while (true) {
    let n0 = u0 * u0 + v0 * v0, n1 = u1 * u1 + v1 * v1;
    if (n1 < n0) { [u0, v0, u1, v1] = [u1, v1, u0, v0]; [n0, n1] = [n1, n0]; }
    if (n0 === 0n) break;
    const dot = u0 * u1 + v0 * v1;
    const q = (2n * dot + (dot >= 0n ? n0 : -n0)) / (2n * n0);
    if (q === 0n) break;
    u1 -= q * u0;
    v1 -= q * v0;
  }
  return [[u0, v0], [u1, v1]];
}

// --- Elliptic Curve helpers over F_p ---
export function ecAdd(p1, p2, a, p) {
  if (!p1) return p2;
  if (!p2) return p1;
  const [x1, y1] = p1, [x2, y2] = p2;
  let lam;
  if (x1 === x2) {
    if (mod(y1 + y2, p) === 0n) return null;
    lam = mod((3n * x1 * x1 + a) * modInv(2n * y1, p), p);
  } else {
    lam = mod((y2 - y1) * modInv(x2 - x1, p), p);
  }
  const x3 = mod(lam * lam - x1 - x2, p);
  const y3 = mod(lam * (x1 - x3) - y1, p);
  return [x3, y3];
}

export function ecMul(k, pt, a, p) {
  if (!pt || k === 0n) return null;
  let n = k, cur = pt;
  if (n < 0n) { cur = [pt[0], mod(-pt[1], p)]; n = -n; }
  let res = null;
  while (n > 0n) {
    if (n & 1n) res = ecAdd(res, cur, a, p);
    cur = ecAdd(cur, cur, a, p);
    n >>= 1n;
  }
  return res;
}

function projAddModP2(P1, P2, a, b, p2) {
  const [X1, Y1, Z1] = P1, [X2, Y2, Z2] = P2;
  const b3 = mod(3n * b, p2);
  const t0 = mod(X1 * Y2 + X2 * Y1, p2);
  const t1 = mod(Y1 * Y2, p2);
  const t2 = mod(X1 * Z2 + X2 * Z1, p2);
  const t3 = mod(Z1 * Z2, p2);
  const t4 = mod(Y1 * Z2 + Y2 * Z1, p2);
  const t5 = mod(X1 * X2, p2);
  const u1 = mod(t1 - a * t2 - b3 * t3, p2);
  const u2 = mod(t1 + a * t2 + b3 * t3, p2);
  const u3 = mod(a * t5 + b3 * t2 - a * a * t3, p2);
  const u4 = mod(3n * t5 + a * t3, p2);
  return [mod(t0 * u1 - t4 * u3, p2), mod(u4 * u3 + u2 * u1, p2), mod(t4 * u2 + t0 * u4, p2)];
}

function projMulModP2(k, pt, a, b, p2) {
  let res = [0n, 1n, 0n], cur = pt, n = k;
  while (n > 0n) {
    if (n & 1n) res = projAddModP2(res, cur, a, b, p2);
    cur = projAddModP2(cur, cur, a, b, p2);
    n >>= 1n;
  }
  return res;
}

// --- 1D Complex FFT for Browser 2D-Shor QFT ---
function fft1d(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len;
    const wRe = Math.cos(ang), wIm = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cRe = 1, cIm = 0;
      for (let k = 0; k < half; k++) {
        const uRe = re[i + k], uIm = im[i + k];
        const vRe = re[i + k + half] * cRe - im[i + k + half] * cIm;
        const vIm = re[i + k + half] * cIm + im[i + k + half] * cRe;
        re[i + k] = uRe + vRe; im[i + k] = uIm + vIm;
        re[i + k + half] = uRe - vRe; im[i + k + half] = uIm - vIm;
        const nxtRe = cRe * wRe - cIm * wIm;
        cIm = cRe * wIm + cIm * wRe;
        cRe = nxtRe;
      }
    }
  }
  const scale = 1 / Math.sqrt(n);
  for (let i = 0; i < n; i++) { re[i] *= scale; im[i] *= scale; }
}

// --- Main Unified Browser Solver Dispatcher ---
export function solveDiscreteLogBrowser(input, onProgress = () => {}) {
  const t0 = performance.now();
  const method = String(input.method || 'pollard-rho');
  if (EXTRA_SOLVERS.has(method)) {
    return EXTRA_SOLVERS.get(method)(input, onProgress);
  }

  const p = BigInt(input.p);
  const maxOps = Number(input.maxOps || 1_500_000);

  if (method === 'ecdlp-rho' || method === 'anomalous-smart') {
    const a = BigInt(input.a ?? 2), b = BigInt(input.b ?? 3);
    const P = [BigInt(input.px), BigInt(input.py)];
    const Q = [BigInt(input.qx), BigInt(input.qy)];
    const ord = BigInt(input.order || p);

    if (method === 'anomalous-smart') {
      const p2 = p * p;
      if (ecMul(p, P, a, p) !== null) throw new Error('Curve is not anomalous (#E(F_p) != p)');
      const lift = (pt, bVal) => {
        const [x0, y0] = pt;
        const rhs = mod(x0 * x0 * x0 + a * x0 + bVal, p2);
        const def = mod(rhs - y0 * y0, p2) / p;
        const t = mod(def * modInv(2n * y0, p), p);
        return [mod(x0, p2), mod(y0 + t * p, p2), 1n];
      };
      let b2 = mod(b, p2);
      let pP = projMulModP2(p, lift(P, b2), mod(a, p2), b2, p2);
      let pQ = projMulModP2(p, lift(Q, b2), mod(a, p2), b2, p2);
      let logP = mod(-((pP[0] / p) * modInv(pP[1] % p, p)), p);
      let logQ = mod(-((pQ[0] / p) * modInv(pQ[1] % p, p)), p);
      if (logP === 0n) {
        b2 = mod(b + p, p2);
        pP = projMulModP2(p, lift(P, b2), mod(a, p2), b2, p2);
        pQ = projMulModP2(p, lift(Q, b2), mod(a, p2), b2, p2);
        logP = mod(-((pP[0] / p) * modInv(pP[1] % p, p)), p);
        logQ = mod(-((pQ[0] / p) * modInv(pQ[1] % p, p)), p);
      }
      const k = mod(logQ * modInv(logP, p), p);
      const check = ecMul(k, P, a, p);
      const ok = check && check[0] === Q[0] && check[1] === Q[1];
      return {
        algorithm: method, status: ok ? 'complete' : 'impossible', x: ok ? k.toString() : null,
        verified: Boolean(ok), operations: p.toString(2).length * 2, wall_seconds: (performance.now() - t0) / 1000,
        metadata: { p_adic_log_P: logP.toString(), p_adic_log_Q: logQ.toString() },
      };
    }

    // ECDLP Pollard rho
    if (Q[0] === P[0] && Q[1] === P[1]) {
      return { algorithm: method, status: 'complete', x: '1', verified: true, operations: 1, wall_seconds: (performance.now() - t0) / 1000 };
    }
    let ops = 0;
    for (let att = 0n; att < 12n && ops < maxOps; att++) {
      const a0 = (att * 123457n + 3n) % ord, b0 = (att * 76543n + 1n) % ord;
      const R0 = ecAdd(ecMul(a0, P, a, p), ecMul(b0, Q, a, p), a, p);
      const step = (R, av, bv) => {
        const bkt = R ? Number(R[0] % 3n) : 0;
        if (bkt === 0) return [ecAdd(R, Q, a, p), av, (bv + 1n) % ord];
        if (bkt === 1) return [ecAdd(R, R, a, p), (2n * av) % ord, (2n * bv) % ord];
        return [ecAdd(R, P, a, p), (av + 1n) % ord, bv];
      };
      let [tR, ta, tb] = [R0, a0, b0];
      let [hR, ha, hb] = step(R0, a0, b0);
      const samePt = (u, v) => (u === null && v === null) || (u && v && u[0] === v[0] && u[1] === v[1]);
      while (!samePt(tR, hR) && ops < maxOps) {
        [tR, ta, tb] = step(tR, ta, tb);
        const mid = step(hR, ha, hb);
        [hR, ha, hb] = step(mid[0], mid[1], mid[2]);
        ops += 3;
      }
      const lhs = mod(tb - hb, ord), rhs = mod(ha - ta, ord);
      if (lhs === 0n) continue;
      for (const cand of solveLinearCongruenceBig(lhs, rhs, ord)) {
        const chk = ecMul(cand, P, a, p);
        if (chk && chk[0] === Q[0] && chk[1] === Q[1]) {
          return { algorithm: method, status: 'complete', x: cand.toString(), verified: true, operations: ops, wall_seconds: (performance.now() - t0) / 1000 };
        }
      }
    }
    return { algorithm: method, status: 'partial', x: null, verified: false, operations: ops, wall_seconds: (performance.now() - t0) / 1000 };
  }

  // F_p* Solvers
  const g = mod(BigInt(input.g), p);
  const h = mod(BigInt(input.h), p);
  const ord = input.order ? BigInt(input.order) : (p - 1n);
  const verify = x => x !== null && x >= 0n && modPow(g, x, p) === h;

  if (method === 'trial' || method === 'trial-multiplication') {
    let cur = 1n, ops = 0;
    const lim = ord < BigInt(maxOps) ? Number(ord) : maxOps;
    for (let k = 0; k <= lim; k++) {
      ops++;
      if (cur === h) return { algorithm: 'trial', status: 'complete', x: String(k), verified: verify(BigInt(k)), operations: ops, wall_seconds: (performance.now() - t0) / 1000 };
      cur = (cur * g) % p;
    }
    return { algorithm: 'trial', status: 'partial', x: null, verified: false, operations: ops, wall_seconds: (performance.now() - t0) / 1000 };
  }

  if (method === 'bsgs') {
    const mBig = isqrtBig(ord) + 1n;
    if (mBig * 2n > BigInt(maxOps)) {
      return { algorithm: 'bsgs', status: 'partial', x: null, verified: false, operations: 0, wall_seconds: (performance.now() - t0) / 1000, metadata: { required_steps: (mBig * 2n).toString() } };
    }
    const m = Number(mBig);
    const table = new Map();
    let cur = 1n;
    for (let j = 0; j < m; j++) {
      if (!table.has(cur)) table.set(cur, BigInt(j));
      cur = (cur * g) % p;
    }
    onProgress({ stage: 'giant-steps', progress: 0.5 });
    const step = modPow(modInv(g, p), mBig, p);
    let gamma = h;
    for (let i = 0; i <= m; i++) {
      if (table.has(gamma)) {
        const x = (BigInt(i) * mBig + table.get(gamma)) % ord;
        if (verify(x)) return { algorithm: 'bsgs', status: 'complete', x: x.toString(), verified: true, operations: m + i + 1, wall_seconds: (performance.now() - t0) / 1000, metadata: { m } };
      }
      gamma = (gamma * step) % p;
    }
    return { algorithm: 'bsgs', status: 'impossible', x: null, verified: false, operations: 2 * m, wall_seconds: (performance.now() - t0) / 1000 };
  }

  if (method === 'pollard-rho' || method === 'pollard-rho-dl') {
    if (h === 1n) return { algorithm: 'pollard-rho', status: 'complete', x: '0', verified: true, operations: 1, wall_seconds: (performance.now() - t0) / 1000 };
    if (h === g) return { algorithm: 'pollard-rho', status: 'complete', x: '1', verified: true, operations: 1, wall_seconds: (performance.now() - t0) / 1000 };
    let ops = 0;
    for (let att = 0n; att < 16n && ops < maxOps; att++) {
      const a0 = (att * 2654435761n + 5n) % ord, b0 = (att * 97531n + 1n) % ord;
      const x0 = (modPow(g, a0, p) * modPow(h, b0, p)) % p;
      const step = (xv, av, bv) => {
        const bkt = Number(xv % 3n);
        if (bkt === 0) return [(xv * h) % p, av, (bv + 1n) % ord];
        if (bkt === 1) return [(xv * xv) % p, (2n * av) % ord, (2n * bv) % ord];
        return [(xv * g) % p, (av + 1n) % ord, bv];
      };
      let [tx, ta, tb] = [x0, a0, b0];
      let [hx, ha, hb] = step(x0, a0, b0);
      while (tx !== hx && ops < maxOps) {
        [tx, ta, tb] = step(tx, ta, tb);
        const mid = step(hx, ha, hb);
        [hx, ha, hb] = step(mid[0], mid[1], mid[2]);
        ops += 3;
      }
      if (tx === hx) {
        const lhs = mod(tb - hb, ord), rhs = mod(ha - ta, ord);
        if (lhs !== 0n) {
          for (const cand of solveLinearCongruenceBig(lhs, rhs, ord)) {
            if (verify(cand)) return { algorithm: 'pollard-rho', status: 'complete', x: cand.toString(), verified: true, operations: ops, wall_seconds: (performance.now() - t0) / 1000 };
          }
        }
      }
    }
    return { algorithm: 'pollard-rho', status: 'partial', x: null, verified: false, operations: ops, wall_seconds: (performance.now() - t0) / 1000 };
  }

  if (method === 'pollard-kangaroo') {
    const low = BigInt(input.low ?? 0);
    const high = input.high !== undefined && input.high !== '' ? BigInt(input.high) : (p - 2n);
    const width = high - low;
    if (width <= 0n) {
      const ok = verify(low);
      return { algorithm: 'pollard-kangaroo', status: ok ? 'complete' : 'impossible', x: ok ? low.toString() : null, verified: ok, operations: 1, wall_seconds: (performance.now() - t0) / 1000 };
    }
    const sq = isqrtBig(width);
    const meanJump = sq / 3n > 1n ? sq / 3n : 1n;
    const maxP = Math.max(1, (meanJump * 4n).toString(2).length - 1);
    const jumps = Array.from({ length: 16 }, (_, i) => 1n << BigInt(Math.floor((i * maxP) / 15)));
    const actualMean = jumps.reduce((s, v) => s + v, 0n) / 16n || 1n;
    const jumpMuls = jumps.map(j => modPow(g, j, p));
    const nTame = Number(4n * actualMean + 2n * sq < BigInt(maxOps / 2) ? 4n * actualMean + 2n * sq : BigInt(Math.floor(maxOps / 2)));
    const traps = new Map();
    let tameExp = high, tamePos = modPow(g, tameExp, p), ops = 1;
    for (let i = 0; i < nTame; i++) {
      if ((tamePos & 15n) === 0n) traps.set(tamePos, tameExp);
      const idx = Number(tamePos & 15n);
      tameExp += jumps[idx];
      tamePos = (tamePos * jumpMuls[idx]) % p;
      ops++;
    }
    traps.set(tamePos, tameExp);
    const maxSpan = tameExp - low;
    for (let att = 0n; att < 5n && ops < maxOps; att++) {
      let wildOff = att * (actualMean / 3n + 1n);
      let wildPos = (h * modPow(g, wildOff, p)) % p;
      while (wildOff <= maxSpan && ops < maxOps) {
        ops++;
        if (traps.has(wildPos)) {
          const diff = traps.get(wildPos) - wildOff;
          for (const cand of [diff, mod(diff, p - 1n)]) {
            if (cand >= low && cand <= high && verify(cand)) {
              return { algorithm: 'pollard-kangaroo', status: 'complete', x: cand.toString(), verified: true, operations: ops, wall_seconds: (performance.now() - t0) / 1000, metadata: { traps: traps.size } };
            }
          }
        }
        const idx = Number(wildPos & 15n);
        wildOff += jumps[idx];
        wildPos = (wildPos * jumpMuls[idx]) % p;
      }
    }
    return { algorithm: 'pollard-kangaroo', status: 'partial', x: null, verified: false, operations: ops, wall_seconds: (performance.now() - t0) / 1000 };
  }

  if (method === 'pohlig-hellman') {
    const fac = factorBigInt(ord);
    const rems = [], mods = [], trace = [];
    let ops = 0;
    for (const [q, e] of fac) {
      const qe = q ** BigInt(e);
      const gq = modPow(g, ord / q, p);
      const gSub = modPow(g, ord / qe, p);
      const hSub = modPow(h, ord / qe, p);
      let xk = 0n, gamma = 1n, dPrev = 0n;
      for (let k = 0; k < e; k++) {
        if (k > 0) gamma = (gamma * modPow(gSub, dPrev * (q ** BigInt(k - 1)), p)) % p;
        const hk = modPow((hSub * modInv(gamma, p)) % p, q ** BigInt(e - 1 - k), p);
        const sub = solveDiscreteLogBrowser({ method: q <= 4096n ? 'bsgs' : 'pollard-rho', p: p.toString(), g: gq.toString(), h: hk.toString(), order: q.toString(), maxOps });
        ops += sub.operations || 1;
        if (sub.status !== 'complete' || sub.x === null) {
          return { algorithm: 'pohlig-hellman', status: 'partial', x: null, verified: false, operations: ops, wall_seconds: (performance.now() - t0) / 1000, trace };
        }
        dPrev = BigInt(sub.x);
        xk += dPrev * (q ** BigInt(k));
      }
      rems.push(xk % qe);
      mods.push(qe);
      trace.push({ prime: q.toString(), exp: e, residue: (xk % qe).toString() });
    }
    const [xAll] = crtBig(rems, mods);
    const x = xAll % ord;
    return { algorithm: 'pohlig-hellman', status: verify(x) ? 'complete' : 'impossible', x: x.toString(), verified: verify(x), operations: ops, wall_seconds: (performance.now() - t0) / 1000, trace };
  }

  if (method === 'index-calculus') {
    // Browser rational index calculus up to ~34 bits
    const lnP = Math.log(Number(p));
    const B = Math.max(19, Math.min(450, Math.floor(Math.exp(0.65 * Math.sqrt(lnP * Math.max(1, Math.log(lnP)))))));
    const fb = [];
    for (let c = 2; c <= B; c++) {
      let pr = true;
      for (let d = 2; d * d <= c; d++) if (c % d === 0) { pr = false; break; }
      if (pr) fb.push(BigInt(c));
    }
    const k = fb.length;
    const facOrd = factorBigInt(p - 1n);
    const factorSmooth = val => {
      if (val <= 0n) return null;
      let rem = val;
      const ex = new Array(k).fill(0n);
      for (let i = 0; i < k; i++) {
        const r = fb[i];
        if (r * r > rem && rem > fb[k - 1]) break;
        while (rem % r === 0n) { ex[i] += 1n; rem /= r; }
        if (rem === 1n) return ex;
      }
      return rem === 1n ? ex : null;
    };
    const solveModQe = (rows, q, e) => {
      const modQe = q ** BigInt(e);
      const mat = rows.map(([cfs, rhs]) => [...cfs.map(c => mod(c, modQe)), mod(rhs, modQe)]);
      const pivs = new Array(k).fill(-1);
      let rIdx = 0;
      for (let col = 0; col < k; col++) {
        let piv = -1;
        for (let i = rIdx; i < mat.length; i++) if (mat[i][col] % q !== 0n) { piv = i; break; }
        if (piv < 0) return null;
        [mat[rIdx], mat[piv]] = [mat[piv], mat[rIdx]];
        const inv = modInv(mat[rIdx][col], modQe);
        for (let j = col; j <= k; j++) mat[rIdx][j] = (mat[rIdx][j] * inv) % modQe;
        for (let i = 0; i < mat.length; i++) {
          if (i !== rIdx && mat[i][col] !== 0n) {
            const f = mat[i][col];
            for (let j = col; j <= k; j++) mat[i][j] = mod(mat[i][j] - f * mat[rIdx][j], modQe);
          }
        }
        pivs[col] = rIdx++;
        if (rIdx === mat.length && col < k - 1) return null;
      }
      return pivs.map(r => mat[r][k] % modQe);
    };
    const rels = [], hits = new Array(k).fill(0);
    let active = 0, ops = 0, tExp = 1n, nextSolve = k + 8;
    const half = (p - 1n) / 2n;
    while (ops < Math.min(maxOps, 80000)) {
      ops++;
      const w = modPow(g, tExp, p);
      const [[u0, v0]] = gauss2dBig(w, p);
      if (u0 !== 0n && v0 !== 0n) {
        const eu = factorSmooth(u0 < 0n ? -u0 : u0);
        if (eu) {
          const ev = factorSmooth(v0 < 0n ? -v0 : v0);
          if (ev) {
            const diff = eu.map((a, idx) => a - ev[idx]);
            if (diff.some(v => v !== 0n)) {
              const sign = ((u0 < 0n) !== (v0 < 0n)) ? half : 0n;
              rels.push([diff, mod(tExp - sign, p - 1n)]);
              diff.forEach((v, idx) => { if (v !== 0n && !hits[idx]) { hits[idx] = 1; active++; } });
            }
          }
        }
      }
      tExp = (tExp * 5n + 2654435761n) % (p - 1n) || 2n;
      if (active === k && rels.length >= nextSolve) {
        nextSolve = rels.length + 8;
        const perMod = [], mods = [];
        let okSolve = true;
        for (const [q, e] of facOrd) {
          const sq = solveModQe(rels, q, e);
          if (!sq) { okSolve = false; break; }
          perMod.push(sq); mods.push(q ** BigInt(e));
        }
        if (okSolve) {
          const fbLogs = Array.from({ length: k }, (_, vi) => crtBig(perMod.map(s => s[vi]), mods)[0] % (p - 1n));
          for (let s = 1n; s < 12000n; s++) {
            ops++;
            const ws = (h * modPow(g, s, p)) % p;
            const [[du, dv]] = gauss2dBig(ws, p);
            if (du !== 0n && dv !== 0n) {
              const eu = factorSmooth(du < 0n ? -du : du);
              const ev = eu ? factorSmooth(dv < 0n ? -dv : dv) : null;
              if (eu && ev) {
                const sign = ((du < 0n) !== (dv < 0n)) ? half : 0n;
                let sum = sign - s;
                for (let i = 0; i < k; i++) sum += (eu[i] - ev[i]) * fbLogs[i];
                const cand = mod(sum, ord);
                if (verify(cand)) {
                  return { algorithm: 'index-calculus', status: 'complete', x: cand.toString(), verified: true, operations: ops, wall_seconds: (performance.now() - t0) / 1000, metadata: { bound: B, factor_base: k, relations: rels.length } };
                }
              }
            }
          }
          break;
        }
      }
    }
    return { algorithm: 'index-calculus', status: 'partial', x: null, verified: false, operations: ops, wall_seconds: (performance.now() - t0) / 1000, metadata: { bound: B, relations: rels.length } };
  }

  if (method === 'shor-2d-qft' || method === 'q_shor_2d' || method === 'regev-2d-lattice' || method === 'q_regev_2d') {
    if (p > 512n) {
      return { algorithm: method, status: 'partial', x: null, verified: false, operations: 0, wall_seconds: (performance.now() - t0) / 1000, metadata: { reason: 'Browser 2D statevector caps at p <= 512; switch Execution to Recall Server for GPU/Julia Q <= 2048!' } };
    }
    const ordNum = Number(ord);
    let Q = 8;
    while (Q < ordNum && Q < 128) Q <<= 1;
    const gPows = [1n], hPows = [1n];
    for (let i = 1; i < Q; i++) {
      gPows.push((gPows[i - 1] * g) % p);
      hPows.push((hPows[i - 1] * h) % p);
    }
    const measured = (gPows[3 % Q] * hPows[5 % Q]) % p;
    const reGrid = Array.from({ length: Q }, () => new Float64Array(Q));
    const imGrid = Array.from({ length: Q }, () => new Float64Array(Q));
    let count = 0;
    for (let u = 0; u < Q; u++) {
      for (let v = 0; v < Q; v++) {
        if ((gPows[u] * hPows[v]) % p === measured) { reGrid[u][v] = 1; count++; }
      }
    }
    const norm = 1 / Math.sqrt(Math.max(1, count));
    for (let u = 0; u < Q; u++) {
      for (let v = 0; v < Q; v++) reGrid[u][v] *= norm;
      fft1d(reGrid[u], imGrid[u]);
    }
    const peaks = [];
    for (let k2 = 0; k2 < Q; k2++) {
      const colRe = new Float64Array(Q), colIm = new Float64Array(Q);
      for (let u = 0; u < Q; u++) { colRe[u] = reGrid[u][k2]; colIm[u] = imGrid[u][k2]; }
      fft1d(colRe, colIm);
      for (let k1 = 0; k1 < Q; k1++) {
        const pr = colRe[k1] * colRe[k1] + colIm[k1] * colIm[k1];
        if (pr > 1e-6) peaks.push({ k1, k2, probability: Number(pr.toFixed(6)) });
      }
    }
    peaks.sort((a, b) => b.probability - a.probability);
    for (const pk of peaks.slice(0, 18)) {
      if (pk.k1 === 0 && pk.k2 === 0) continue;
      const m1 = BigInt(Math.round((pk.k1 * ordNum) / Q)) % ord;
      const m2 = BigInt(Math.round((pk.k2 * ordNum) / Q)) % ord;
      for (const d1 of [0n, -1n, 1n]) {
        for (const d2 of [0n, -1n, 1n]) {
          const a1 = mod(m1 + d1, ord), b1 = mod(m2 + d2, ord);
          if (a1 === 0n) continue;
          for (const cand of [...solveLinearCongruenceBig(a1, b1, ord), ...solveLinearCongruenceBig(a1, mod(-b1, ord), ord)]) {
            if (verify(cand)) {
              return {
                algorithm: method, status: 'complete', x: cand.toString(), verified: true,
                operations: Q * Q * Math.log2(Q), wall_seconds: (performance.now() - t0) / 1000,
                metadata: { backend: 'browser-2d-statevector', Q, state_amplitudes: Q * Q, top_peaks: peaks.slice(0, 6) },
              };
            }
          }
        }
      }
    }
    return { algorithm: method, status: 'partial', x: null, verified: false, operations: Q * Q, wall_seconds: (performance.now() - t0) / 1000, metadata: { Q, top_peaks: peaks.slice(0, 6) } };
  }

  throw new Error(`Unknown browser method: ${method}`);
}

export function generateSeededProblem(bits, category, seed) {
  let s = BigInt(seed || 20261218) & ((1n << 62n) - 1n);
  const nextRand = () => { s = (s * 6364136223846793005n + 1442695040888963407n) & ((1n << 64n) - 1n); return s; };
  const b = Math.max(12, Math.min(56, Number(bits || 28)));

  if (category === 'smooth-order') {
    const smalls = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n];
    let ord = 2n;
    while (ord.toString(2).length < b - 4) {
      ord *= smalls[Number(nextRand() % BigInt(smalls.length))];
    }
    let k = 1n;
    while (!isPrimeBig(ord * k + 1n)) k += 1n;
    const p = ord * k + 1n;
    const g = 5n;
    const x = (nextRand() % (p - 3n)) + 2n;
    return { p: p.toString(), g: g.toString(), h: modPow(g, x, p).toString(), order: (p - 1n).toString(), recommended: 'pohlig-hellman' };
  }

  const lowQ = 1n << BigInt(b - 2);
  const spanQ = (1n << BigInt(b - 2)) - 1n;
  let q = (lowQ + (nextRand() % spanQ)) | 1n;
  while (true) {
    if (q % 3n !== 1n && isPrimeBig(q) && isPrimeBig(2n * q + 1n)) break;
    q += 2n;
  }
  const p = 2n * q + 1n;
  let g = 2n;
  while (modPow(g, 2n, p) === 1n || modPow(g, q, p) === 1n) g += 1n;

  if (category === 'bounded-interval') {
    const low = 1n << BigInt(b - 2);
    const win = 1n << BigInt(Math.min(22, Math.max(10, Math.floor(b / 2))));
    const x = low + (nextRand() % win);
    return { p: p.toString(), g: g.toString(), h: modPow(g, x, p).toString(), low: low.toString(), high: (low + win).toString(), recommended: 'pollard-kangaroo' };
  }

  const x = (nextRand() % (p - 3n)) + 2n;
  return { p: p.toString(), g: g.toString(), h: modPow(g, x, p).toString(), order: (p - 1n).toString(), recommended: b <= 24 ? 'bsgs' : 'index-calculus' };
}
