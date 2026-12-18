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
