# Structural Duality Between Integer Factoring and Discrete Logs

Placed side by side with our sister site [Integer Factorization](https://int-fac.lookeng.cn/), the two classical pillars of algebraic cryptanalysis reveal themselves as **mirror projections of a single number-theoretic engine under dual boundary conditions**: an *unknown ring factorization* versus an *unknown exponent in a public group*.

## Six-Layer Mirror Correspondence

| Dimension | Integer Factorization (RSA Track) | Discrete Logarithm & DH (This Site) |
|---|---|---|
| **Public Input vs Secret** | Public composite $N = pq$; hidden isomorphism $\mathbb{Z}/N\mathbb{Z} \cong \mathbb{F}_p \times \mathbb{F}_q$ | Public group $\mathbb{F}_p^\times$ or $E(\mathbb{F}_q)$; hidden scalar $g^x = h$ |
| **Black-Box Collision** | Pollard $\rho$ mod unknown $p$: $O(\sqrt{p}) \le O(N^{1/4})$ | [Pollard $\rho$-DL](#/algorithm/pollard-rho-dl) / [BSGS](#/algorithm/bsgs) in order-$\ell$ group: $\Theta(\sqrt{\ell})$ |
| **Smooth Group Order** | Pollard $p-1$, Williams $p+1$, Lenstra ECM (guessing a smooth hidden order) | [Pohlig–Hellman](#/algorithm/pohlig-hellman) (group order is public; smoothness breaks DLP in poly time!) |
| **Subexponential Sieves** | Quadratic Sieve ($L_N[1/2, 1]$) → GNFS ($L_N[1/3, (64/9)^{1/3}]$) | [Index Calculus](#/algorithm/index-calculus) ($L_p[1/2, \sqrt{2}]$) → [NFS-DL](#/algorithm/nfs-dl) ($L_p[1/3, (64/9)^{1/3}]$) |
| **Sparse Linear Algebra** | Kernel over $\mathbb{F}_2$ (bit-packed XOR) to build $X^2 \equiv Y^2 \pmod N$ | Kernel over $\mathbb{F}_\ell$ (or $\mathbb{Z}/q^e\mathbb{Z}$) + Schirokauer maps to solve factor-base logs |
| **Quantum BQP Collapse** | 1D period finding on $f(u) = a^u \bmod N$ | [2D Hidden Subgroup](#/algorithm/shor-2d-dlog) on $f(u,v) = g^u h^v \bmod p$ ($k_2 \equiv x k_1 \pmod{\ell}$) |

## Why Both Hit the Exact $(64/9)^{1/3} \approx 1.923$ Constant

Both GNFS and NFS-DL balance Canfield–Erdős–Pomerance smoothness probability $u^{-u}$ against $B^2$ Block Wiedemann sparse linear algebra at polynomial degree $d = (3 \ln p / \ln\ln p)^{1/3}$ and smoothness exponent $\beta = (8/9)^{1/3}$, converging to $L[1/3, (64/9)^{1/3}]$. That is why **RSA-240 (795-bit factoring)** and **DLP-240 (795-bit prime-field discrete log)** were solved side-by-side in 2019 using CADO-NFS.

## Where They Diverge: Mod-$\ell$ Linear Algebra & Precomputation Amortization

While NFS-DL pays a steeper per-step linear-algebra cost (multi-precision arithmetic mod $\ell$ plus Schirokauer unit maps instead of 64-way bit-sliced $\mathbb{F}_2$ XOR), it grants an attacker **precomputation amortization**: whereas every RSA user generates a fresh modulus $N_i$, millions of DH servers sharing a single prime $p$ share the *same* factor-base matrix, allowing individual session keys to be broken via much cheaper $L_p[1/3, 3^{1/3}]$ special-$q$ descent.
