# Why Ordinary Elliptic Curves Defeat Index Calculus

Switching from 3072-bit finite-field DH to 256-bit X25519 shrinks public keys by $12\times$ while preserving ~128-bit classical security. Why can we not pick a factor base of "small curve points" and run index calculus on an ordinary prime-field curve $E(\mathbb{F}_p)$?

## The Néron–Tate Canonical Height Barrier

Factoring an element over a small basis requires lifting from $\mathbb{F}_p$ to a global ring. Lifting $w \in \mathbb{F}_p^\times$ to $\mathbb{Z}$ gives logarithmic height $\ln w \le \ln p$. By contrast, lifting curve points from $E(\mathbb{F}_p)$ to a number-field curve $\mathcal{E}(\mathbb{Q})$ confronts the **quadratic Néron–Tate canonical height $\hat{h}(P)$**: as analyzed by Silverman (2000) in the *Xedni Calculus*, forcing $\mathcal{E}(\mathbb{Q})$ to have high Mordell–Weil rank inflates curve discriminant and point heights so severely that finding low-height lifts is exponentially rarer than a direct $O(\sqrt{p})$ Pollard $\rho$ collision!

## Closing Every Algebraic Backdoor

Because generic ordinary curves resist index calculus, secure curve engineering reduces to sealing every algebraic homomorphism into an easier group:

| Algebraic Backdoor | Vulnerability Condition | Target Group & Attack Cost | Standard Defense (Curve25519 / P-256) |
|---|---|---|---|
| **Pohlig–Hellman & Twist Attacks** | Smooth factors in $\#E(\mathbb{F}_p)$ or quadratic twist $\#E'(\mathbb{F}_p)$ | Small subgroups via CRT: $O(\sum \sqrt{q_i})$ | Prime or twist-secure near-prime order (Curve25519 cofactors $8$ and $4$ with scalar clamping) |
| **[MOV / Frey–Rück Pairings](#/algorithm/mov-frey-ruck)** | Tiny embedding degree $k = \operatorname{ord}_\ell(p)$ (e.g. supersingular $k \le 6$) | Multiplicative group $\mathbb{F}_{p^k}^\times$: $L_{p^k}[1/3]$ | Enforce huge embedding degree $k \approx \ell \approx 2^{250}$ |
| **[Smart Anomalous $p$-adic Log](#/algorithm/anomalous-smart)** | Frobenius trace $t = 1$ ($\#E(\mathbb{F}_p) = p$) | Formal additive group $(\mathbb{F}_p, +)$: **$O(\log^3 p)$ polynomial time!** | Explicitly verify $\#E(\mathbb{F}_p) \ne p$ |
| **Weil Descent (GHS)** | Curves over composite extensions $\mathbb{F}_{q^n}$ | Hyperelliptic Jacobian index calculus | Work directly over **prime fields $\mathbb{F}_p$** ($n=1$) |
## December 2026 Frontier Discussion: Elliptic-Net & Lattice Gaussian-Sum $L_q[1/2, \sqrt{12}]$ Preprint

For decades, general elliptic-curve discrete logarithms (ECDLP) over arbitrary finite fields $\mathbb{F}_q$ outside special traps (anomalous curves, small embedding degrees, small-characteristic extensions) were widely thought to require fully exponential $\Theta(\sqrt{q})$ classical time matching the generic group lower bound. On 16 December 2026, Kaiyi Zhang (Tsinghua University) released a 37-page preprint, *Elliptic Curve Discrete Logarithms in L[1/2] Time* (alongside a companion Lean 4 existence archive `ec-dlog-lean-v1`), proposing a deterministic single-tape classical route claiming worst-case bit time $L_q[1/2, \sqrt{12}]$ without relying on rational curve lifting or Mordell–Weil factor bases.

### Six Mathematical Pillars Behind the Construction

Rather than searching for smooth elements over a factor base, the preprint recasts scalar search into weighted algebraic sums and lattice Gaussian sums using six interacting ingredients:

1. **Schoof/Pila Point Counting & Primary Stripping**: Deterministically computes $N_E = \#E(\mathbb{F}_q)$ in polynomial bit time, then strips the $2^a$ and $p^b$ primary blocks via Pohlig–Hellman to isolate an odd order $M$ coprime to $p$.
2. **Multivariable Elliptic Nets & Confluent Riemann–Roch Determinants**: Groups $\approx \sqrt{n}$ scalar bits into $d \sim \alpha \sqrt{n/\log_2 n}$ blocks of radix $Y = B^g$, then encodes $[\sum v_j B_j]P = Q$ through multivariable elliptic nets $W_v$ formed as confluent determinants of the Riemann–Roch basis $1, x, y, x^2, xy, \dots$ of $\mathcal{L}(u[O])$. Because $\deg(D^{H^2} W_v) = O(s^2 H^2)$, this avoids the quadratic Néron–Tate height blow-up of lifting to $\mathcal{E}(\mathbb{Q})$.
3. **Integral Tate Degeneration & Truncated Formal Power Series**: Expresses elliptic-net quotients uniformly across all branches (including characteristics 2 and 3) as formal power series modulo $t^{K+1}$, eliminating denominator singularities simultaneously at interpolation nodes $\lambda$.
4. **Digit-Block Sphere Weighting & Slope Splitting**: Sums elliptic-net weights over entire spheres of digit vectors rather than enumerating individual vectors, splitting signed cones by slope so expanded exponents stay bounded by $D_* Y^2$ (where $D_* = 2^{O(\sqrt{n})}$ contributes $o(\sqrt{n\log n})$ to the exponent).
5. **Windowed Congruences & $2^{O(s)}$ Lattice Gaussian Sums**: Reduces each node evaluation to quadratic-phase Gaussian sums $\sum_{z \in \mathbb{Z}^s} \exp(-\pi\|z - a\|_A^2) e(Q(z))$ over $\mathbb{Z}^s$. Using single-branch quadratic-phase doubling (Poisson–theta reciprocity) and CVP reduction, the preprint evaluates these sums to error $2^{-P}$ in deterministic time $2^{O(s)}(N+P)^{O(1)}$ (removing the $\log^2 s$ exponent in Elkies–Kieffer’s $2^{O(s\log^2 s)}$). Setting $s \sim \sqrt{n}$ absorbs $2^{O(s)}$ into $D_*$, and balancing $Y^{10} + Y^6 n^{d/2}$ minimizes $c(\alpha) = \max(10/\alpha,\; 6/\alpha + \alpha/2)$ at $\alpha = \sqrt{12} \approx 3.4641$.
6. **Single-Tape Locality Accounting**: Isolates long coefficient arrays to the right of the origin and evaluates each node’s inner frequency/window loops inside a $D_*$-bit left workspace, shaving the single-tape constant from $4$ down to $\sqrt{12}$ (with follow-up discussions exploring constants near $c \approx 2$).

### Verification Scope and Practical Security Impact

- **Review & Formalization Status**: The author explicitly notes that the manuscript was primarily AI-generated (OpenAI Codex) and had not yet been checked and understood end-to-end by a human at release. The archived Lean 4 proof (`ec-dlog-lean-v1`) covers an earlier machine proving existence of some unspecified $c > 0$ (Theorem 1.1), while the explicit $c = \sqrt{12}$ algorithm (Theorem 1.2) awaits independent mathematical peer review.
- **Galactic Algorithm — Zero Immediate Threat to 256-bit ECC**: Even assuming every asymptotic lemma survives peer review, the leading term alone at 256 bits (`secp256k1`, NIST P-256, Curve25519) exceeds $\log_2 T \ge \sqrt{12}\sqrt{\ln 2^{256}\ln \ln 2^{256}}/\ln 2 \approx 151$ bits before accounting for $D_* = 2^{O(\sqrt{n})}$ and polynomial factors—millions of times slower than classical generic **Pollard $\rho$ ($\approx 2^{128}$ steps)**. Real-world ECC remains unaffected; its conceptual significance lies in showing how non-generic algebraic representations (elliptic nets + lattice Gaussian sums) can challenge the generic-group barrier asymptotically.
