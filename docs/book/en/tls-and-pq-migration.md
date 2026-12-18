# From FFDHE to X25519 to Hybrid Post-Quantum Key Exchange

Every generational shift in deployed key-exchange protocols over the last fifty years maps directly onto an algorithmic boundary on this site's complexity ladder.

## Three Generations of Key Exchange

| Generation & Standard | Mathematical Problem | Best Classical Attack | Best Quantum Attack | Public Key (~128-bit tier) | Deployment Status |
|---|---|---|---|---|---|
| **Gen 1: Finite-Field FFDHE**<br>(RFC 7919 `ffdhe2048` / `ffdhe3072`) | Subgroup DLP in $\mathbb{F}_p^\times$ | [NFS-DL](#/algorithm/nfs-dl) $L_p[1/3, 1.923]$ | [Shor 2D-QFT](#/algorithm/shor-2d-dlog) $O((\log p)^3)$ | **384 B** (3072-bit) | Legacy fallback with fixed safe primes only; `< 2048-bit` banned |
| **Gen 2: Elliptic-Curve ECDHE**<br>(RFC 7748 `X25519` / `P-256`) | ECDLP on ordinary $E(\mathbb{F}_p)$ | [EC Pollard $\rho$](#/algorithm/ecdlp-rho) $\Theta(\sqrt{\ell}) \approx 2^{128}$ | Shor 2D-QFT (**~2330 logical qubits**) | **32 B** (256-bit) | Classical internet workhorse, yet lower quantum qubit threshold than RSA |
| **Gen 3: Hybrid Post-Quantum**<br>(`X25519MLKEM768` / FIPS 203) | ECDLP **+** Module-LWE over $R_q$ | Pollard $\rho$ **AND** Lattice BKZ ($2^{0.292\beta}$) | Quantum lattice sieve $2^{0.265\beta}$ (**no known BQP break**) | **1216 B** (32 + 1184 B) | Default in modern browsers & TLS 1.3 to defeat Harvest-Now-Decrypt-Later |

## Why Hybrid `X25519MLKEM768` Instead of Standalone Lattice KEM?

Combining both secrets inside the key schedule,
$$K_{\mathrm{hybrid}} = \mathrm{HKDF}\text{-}\mathrm{Extract}(K_{\mathrm{ECDH}} \parallel K_{\mathrm{KEM}}),$$
achieves **provable defense-in-depth**: `ML-KEM-768` immediately protects today's recorded ciphertexts against future quantum decryption (*Harvest Now, Decrypt Later*), while `X25519` adds only 32 bytes and ~30 µs to guarantee battle-tested $\Omega(\sqrt{\ell})$ classical security even if new algebraic structure were ever discovered in structured module lattices. Continue to our sister site [Cryptography Lab](https://crypt.lookeng.cn/) for live `ML-KEM` and `ML-DSA` experiments.
