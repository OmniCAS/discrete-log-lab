import test from 'node:test';
import assert from 'node:assert/strict';
import {modPow, ecMul, solveDiscreteLogBrowser, generateSeededProblem} from '../web/dlog-core.js';
import {runDhSimulation} from '../web/dh-sandbox.js';

test('browser BigInt discrete-logarithm solvers recover verified exponents across F_p*, intervals, EC, and 2D-Shor QFT', () => {
  // 1. Trial, BSGS, Pollard rho on safe primes
  const rTrial = solveDiscreteLogBrowser({method: 'trial', p: '29', g: '2', h: '13', order: '28'});
  assert.equal(rTrial.status, 'complete');
  assert.equal(rTrial.x, '18');
  assert.equal(modPow(2n, BigInt(rTrial.x), 29n), 13n);

  const rBsgs = solveDiscreteLogBrowser({method: 'bsgs', p: '805187', g: '2', h: '394413', order: '805186'});
  assert.equal(rBsgs.status, 'complete');
  assert.equal(modPow(2n, BigInt(rBsgs.x), 805187n), 394413n);

  const rRho = solveDiscreteLogBrowser({method: 'pollard-rho', p: '805187', g: '2', h: '394413', order: '805186'});
  assert.equal(rRho.status, 'complete');
  assert.equal(rRho.x, rBsgs.x);

  // 2. Pollard Kangaroo on 48-bit safe prime with 2^26 window
  const rKang = solveDiscreteLogBrowser({
    method: 'pollard-kangaroo',
    p: '177188150769347', g: '2', h: '51318261358813',
    low: '35184372088832', high: '35184439197696',
  });
  assert.equal(rKang.status, 'complete');
  assert.equal(modPow(2n, BigInt(rKang.x), 177188150769347n), 51318261358813n);

  // 3. Pohlig-Hellman on 64-bit smooth-order prime
  const rPh = solveDiscreteLogBrowser({
    method: 'pohlig-hellman',
    p: '9288760545485721301', g: '2', h: '758242516421104835', order: '9288760545485721300',
  });
  assert.equal(rPh.status, 'complete');
  assert.equal(modPow(2n, BigInt(rPh.x), 9288760545485721301n), 758242516421104835n);

  // 4. Rational Index Calculus on 24-bit safe prime
  const rIc = solveDiscreteLogBrowser({
    method: 'index-calculus',
    p: '13742123', g: '2', h: '10134897', order: '13742122',
  });
  assert.equal(rIc.status, 'complete');
  assert.equal(modPow(2n, BigInt(rIc.x), 13742123n), 10134897n);

  // 5. Elliptic-curve Pollard rho & Smart p-adic anomalous attack
  const rEc = solveDiscreteLogBrowser({
    method: 'ecdlp-rho',
    p: '1009', a: '2', b: '3', px: '3', py: '6', qx: '141', qy: '477', order: '267',
  });
  assert.equal(rEc.status, 'complete');
  assert.deepEqual(ecMul(BigInt(rEc.x), [3n, 6n], 2n, 1009n), [141n, 477n]);

  const rSmart = solveDiscreteLogBrowser({
    method: 'anomalous-smart',
    p: '619', a: '182', b: '553', px: '2', py: '118', qx: '523', qy: '52', order: '619',
  });
  assert.equal(rSmart.status, 'complete');
  assert.equal(rSmart.x, '471');

  // 6. Browser 2D-Shor QFT statevector simulation on F_29* and F_257*
  const rQ29 = solveDiscreteLogBrowser({method: 'shor-2d-qft', p: '29', g: '2', h: '13', order: '28'});
  assert.equal(rQ29.status, 'complete');
  assert.equal(rQ29.x, '18');
  assert.ok(rQ29.metadata.top_peaks.length >= 2);
});

test('4-mode DH sandbox & seeded problem generator run deterministically', () => {
  assert.equal(runDhSimulation('ffdhe').ok, true);
  assert.equal(runDhSimulation('subgroup').compromised, true);
  const lj = runDhSimulation('logjam');
  assert.equal(lj.sessions.length, 3);
  assert.ok(lj.sessions.every(s => s.x !== null));
  assert.equal(runDhSimulation('anomalous').compromised, true);

  for (const cat of ['safe-prime', 'bounded-interval', 'smooth-order']) {
    const g1 = generateSeededProblem(22, cat, 42);
    const g2 = generateSeededProblem(22, cat, 42);
    assert.deepEqual(g1, g2);
  }
});
