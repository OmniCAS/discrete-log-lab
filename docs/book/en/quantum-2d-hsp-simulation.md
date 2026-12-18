# Classical GPU & Julia Simulation Limits of 2D Quantum HSP

While Shor's factoring circuit uses a **single** control register to find the 1D period of $a^u \bmod N$, Shor's discrete-logarithm circuit uses **two** control registers $|u\rangle|v\rangle$ and a two-dimensional Quantum Fourier Transform (2D-QFT). What mathematical geometry governs its interference pattern, and where do classical GPU and SIMD simulators hit the exponential wall?

## From 1D Periodicity to the 2D Dual Lattice Ridge

In $G = \langle g \rangle$ of order $\ell$ with $h = g^x$, the bivariate homomorphism $f(u, v) = g^u h^v = g^{u + xv}$ is constant along cosets of the hidden 1D subgroup $H = \{(u,v) \in \mathbb{Z}_\ell^2 : u + xv \equiv 0 \pmod{\ell}\}$.

```figure shor-2d-ridge
```

1. **Coset collapse**: Measuring $|g^u h^v \bmod p\rangle$ over $(u,v) \in [0, Q)^2$ ($Q = 2^m \ge \ell$) collapses the two control registers onto an affine line $u \equiv c - xv \pmod{\ell}$.
2. **2D-QFT constructive ridge**: Applying $\mathrm{QFT}_Q \otimes \mathrm{QFT}_Q$ produces phase $\exp(-\frac{2\pi i}{Q}(k_1 c + (k_2 - x k_1)v))$, which interferes constructively precisely along the orthogonal dual ridge $m_2 \equiv x \cdot m_1 \pmod{\ell}$ ($m_i = \operatorname{round}(k_i \ell / Q)$). Whenever $\gcd(m_1, \ell) = 1$, a single modular inversion $x \equiv m_2 m_1^{-1} \pmod{\ell}$ recovers the secret exponent!

## Four Classical Simulation Tiers (Browser vs RTX 2080 Ti GPU vs 32-Thread Julia)

| Simulation Backend | Mechanism | Memory Footprint | Practical Envelope on Recall |
|---|---|---|---|
| **Browser JS 2D-FFT** | Coset projection + radix-2 Cooley–Tukey 2D QFT | $O(Q^2)$ complex128 | $Q \le 128$ ($16,384$ amplitudes) in milliseconds, offline-capable |
| **Recall `CuPy` GPU (RTX 2080 Ti)** | On-GPU outer modular coset mask + `cupy.fft.fft2` (`complex64`) | $8 Q^2$ bytes VRAM | **$Q = 2048$ ($4.19 \times 10^6$ complex amplitudes, 38 total qubits) in sub-second GPU time** |
| **Recall `Julia 1.11` 32T SIMD** | `Base.Threads.@threads` 32-core coset kernel & in-place 2D radix-2 FFT | $16 Q^2$ bytes RAM | `< 0.8s` cold start, $Q = 1024$ (1M amplitudes) sub-second |
| **Regev 2D Lattice Reduction** | Multi-shot dual-frequency sampling + Gauss/LLL lattice reduction | $O(d^2)$ basis | Demonstrates Regev's multidimensional post-processing trade-off |

Switch Execution to **Recall Server Native** in the [Online Lab](#/lab) to run `q_shor_2d` live on the RTX 2080 Ti GPU and inspect the measured $(k_1, k_2)$ interference peaks!
