# From Index Calculus to NFS-DL: Smooth Ideals & Mod-ℓ Linear Algebra

Why does discrete logarithm drop from $\Omega(\sqrt{p})$ in a black-box group to subexponential $L_p[1/2]$ and $L_p[1/3]$ over $\mathbb{F}_p^\times$? Because **$\mathbb{Z}$ and algebraic rings of integers $\mathcal{O}_K$ possess unique prime-ideal factorization**, allowing multiplicative group relations to be translated into sparse linear algebra.

## Step 1: 2D Rational Reconstruction Halves Bit-Length ($p \to \sqrt{p}$)

Testing raw residues $w = g^t \bmod p \approx p$ for $B$-smoothness wastes effort. Instead, Gauss 2D reduction on the congruence lattice $\Lambda_t = \{(u, v) \in \mathbb{Z}^2 : u \equiv w v \pmod p\}$ ($\det \Lambda_t = p$) finds $|u_0|, |v_0| \le \sqrt{p}$ in $O(\log^2 p)$ time. Whenever both $|u_0|$ and $|v_0|$ factor over $\mathcal{F} = \{r \le B\}$,
$$g^t \equiv \pm \prod_{r_i \le B} r_i^{e_i(u_0) - e_i(v_0)} \pmod p$$
yields a linear equation modulo $p - 1$. Because $(u/2)^{-u/2} \cdot (u/2)^{-u/2} = (u/2)^{-u} \gg u^{-u}$, two $\sqrt{p}$-sized integers are jointly smooth far more often than one $p$-sized integer.

## Step 2: Two Number Fields & Schirokauer Maps (NFS-DL)

NFS-DL selects polynomials $f, g \in \mathbb{Z}[X]$ sharing a root $m \bmod p$ (e.g. via Joux–Lercier rational polynomial selection with $\operatorname{Res}(f,g) = \pm p$). Coprime pairs $(a, b)$ project $a - b\alpha \in \mathbb{Z}[\alpha]$ and $a - b\beta \in \mathbb{Z}[\beta]$ to the *same* residue $a - bm \in \mathbb{F}_p$, balancing norms so smoothness testing and Block Wiedemann linear algebra mod $\ell$ meet at $L_p[1/3, (64/9)^{1/3}]$.

Two subtleties distinguish NFS-DL from GNFS factoring:
1. **Unit obstructions & Schirokauer maps**: Equal ideal factorizations only agree up to algebraic units $\mathcal{O}_K^\times$; appending $\ell$-adic Schirokauer character columns kills unit contributions mod $\ell$ without computing fundamental units.
2. **Individual logarithm special-$q$ descent**: After solving virtual logarithms of factor-base ideals, a target $h$ is first split into medium primes via rational reconstruction $h g^s \equiv u/v \pmod p$, then recursively descended down a special-$q$ lattice-sieving tree until every leaf lies in the factor base.
