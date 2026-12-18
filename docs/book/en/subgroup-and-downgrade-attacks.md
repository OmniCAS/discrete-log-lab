# Small-Subgroup Confinement, Smooth-Order Traps & Logjam

Mathematical hardness on paper does not automatically survive network wire formats. Real-world Diffie–Hellman failures cluster around two structural hazards: **unvalidated subgroup cofactors** and **amortized precomputation on shared primes**.

## Small-Subgroup Confinement (Lim–Lee Attack)

In Schnorr-subgroup DH, $p - 1 = q \cdot r$ where $g$ generates a 256-bit prime subgroup of order $q$ inside a 2048-bit prime field $\mathbb{F}_p^\times$, cutting exponentiation cost by $8\times$. If the cofactor $r = (p-1)/q$ contains small primes $s_1, s_2, \dots$ and a server reuses a static secret $b$ without verifying $A^q \equiv 1 \pmod p$:

1. An active attacker injects an element $A_{\mathrm{bad}}$ of small order $s_i$ (e.g. $s_i < 2^{16}$);
2. The server derives its session key from $K = A_{\mathrm{bad}}^b \bmod p$, restricting $K$ to only $s_i$ candidates;
3. Testing $0 \le j < s_i$ offline reveals $b \bmod s_i$ immediately; repeating across several small factors of $r$ reconstructs the entire 256-bit secret $b$ via CRT.

Experiment with this attack interactively in our [DH Protocol & Attack Sandbox](#/dh). Defenses are structural: **use safe primes $p = 2q + 1$ (cofactor $2$, eliminating nontrivial small subgroups once $A \notin \{0, 1, p-1\}$ is checked), enforce explicit subgroup membership checks $A^q \equiv 1 \pmod p$, and use ephemeral single-use DH keys**.

## Logjam (2015): Protocol Downgrade Meets NFS-DL Precomputation

Adrian et al. (2015) combined a TLS state-machine downgrade to 1990s `DHE_EXPORT` suites with NFS-DL precomputation: because $\sim 82\%$ of export-enabled servers hardcoded the *same* 512-bit primes, a one-week offline matrix solve per prime enabled **$\sim 70$-second online individual-logarithm descents** during live TLS handshakes—prompting RFC 7919 and TLS 1.3 to retire arbitrary finite-field groups and all primes below 2048 bits.
