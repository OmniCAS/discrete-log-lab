# Shoup–Nechaev Generic Group Lower Bounds & Multi-Target Batching

How fast can an algorithm solve discrete logarithms in a prime-order-$\ell$ cyclic group if it treats group elements purely as opaque handles supporting multiplication and equality checks?

## Shoup's Theorem (1997): $\Omega(\sqrt{\ell})$ Is Information-Theoretically Tight

In Victor Shoup's **Generic Group Model (GGM)**, elements of $\mathbb{Z}/\ell\mathbb{Z}$ are disguised via a random injection $\sigma: \mathbb{Z}/\ell\mathbb{Z} \hookrightarrow \{0,1\}^m$. Starting from $\sigma(1)$ and $\sigma(x)$, each oracle query computes $\sigma(a \pm b \bmod \ell)$.

**Theorem (Nechaev 1994 / Shoup 1997)**: Any randomized generic algorithm making at most $T$ oracle queries recovers a uniform $x \in \mathbb{Z}/\ell\mathbb{Z}$ with probability at most
$$\Pr[\text{recover } x] \le \frac{\binom{T + 2}{2}}{\ell} \approx \frac{T^2}{2\ell}.$$

**Proof intuition (Schwartz–Zippel collision bound)**: Query $k$ evaluates a known affine linear polynomial $L_k(X) = a_k + b_k X \in \mathbb{F}_\ell[X]$ at the secret $x$. Until two distinct polynomials collide ($L_i(x) = L_j(x)$), the oracle outputs independent fresh random labels leaking almost zero information about $x$. By a union bound over all $\binom{T+2}{2}$ pairs, collision probability is at most $\binom{T+2}{2}/\ell$, forcing $T = \Omega(\sqrt{\ell})$. Thus [BSGS](#/algorithm/bsgs) and [Pollard $\rho$](#/algorithm/pollard-rho-dl) are **provably optimal** among representation-independent algorithms.

## Multi-Target Batching & Preprocessing Tradeoffs ($S \cdot T^2 = \Omega(\ell)$)

Two refinements govern real-world parameter sizing:
1. **Batching $M$ targets** $Q_1, \dots, Q_M$ on the same curve costs $O(\sqrt{M \cdot \ell})$ total operations—an amortized $O(\sqrt{\ell / M})$ per target once the first chain is built;
2. **Preprocessing tradeoff (Corrigan-Gibbs & Kogan, EUROCRYPT 2018)**: Any generic algorithm storing an $S$-bit offline table for fixed curve/generator $(E, P)$ and using $T$ online group operations obeys $S \cdot T^2 = \Omega(\ell)$. Even with $S = 2^{80}$ bits of storage, breaking a single 256-bit ECDH key still demands $T \approx 2^{88}$ online curve additions.
