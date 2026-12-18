# From Diffie–Hellman Handshakes to Cyclic-Group Trapdoors

In 1976, Whitfield Diffie and Martin Hellman introduced a construction that launched modern public-key cryptography: two parties who have never met exchange two public messages over an untrusted channel and arrive at a shared secret infeasible for an eavesdropper to compute.

## Asymmetric Cost in One Public Exchange

Fix a public finite cyclic group $G = \langle g \rangle$ of order $\ell$. Over a prime-field subgroup of $\mathbb{F}_p^\times$:

1. Alice samples a secret exponent $a \in \{1, \dots, \ell - 1\}$ and computes $A = g^a \bmod p$ in $O(\log \ell)$ multiplications via square-and-multiply;
2. Bob independently samples $b \in \{1, \dots, \ell - 1\}$ and broadcasts $B = g^b \bmod p$;
3. Alice evaluates $K_A = B^a \bmod p$ while Bob evaluates $K_B = A^b \bmod p$. By exponent commutativity $(g^b)^a = g^{ab} = (g^a)^b$, both parties derive $K = g^{ab} \bmod p$.

```figure dh-trapdoor-flow
```

A passive eavesdropper sees $(G, g, g^a, g^b)$, motivating a strict three-tier hierarchy of hardness assumptions:

| Assumption | Adversary Input | Adversary Goal | Relative Hardness |
|---|---|---|---|
| **Discrete Logarithm (DLP)** | $(g, g^a)$ | Recover integer $a \bmod \ell$ | Hardest (solving DLP immediately breaks CDH and DDH) |
| **Computational DH (CDH)** | $(g, g^a, g^b)$ | Compute group element $g^{ab}$ | Intermediate (reduces to DLP under Mauer–Wolf auxiliary-curve conditions) |
| **Decisional DH (DDH)** | $(g, g^a, g^b, Z)$ | Distinguish $Z = g^{ab}$ from random $g^c$ | Easiest to break (fails immediately on full $\mathbb{F}_p^\times$ via Legendre symbols!) |

## Why DDH Fails Immediately on Full $\mathbb{F}_p^\times$

If $g$ is a primitive root of $\mathbb{F}_p^\times$ (even order $p - 1$), then $g^a \bmod p$ is a quadratic residue if and only if $a$ is **even**. An observer tests $A^{(p-1)/2} \bmod p$ and $B^{(p-1)/2} \bmod p$ in $O(\log p)$ time: $g^{ab}$ is a quadratic residue $75\%$ of the time versus $50\%$ for uniform $g^c$, giving an instant $25\%$ distinguishing advantage.

Working inside the **prime-order-$q$ quadratic-residue subgroup** of a safe prime $p = 2q + 1$ (using $g = g_0^2 \bmod p$) forces every subgroup element to have Legendre symbol $+1$, closing all quotient-character leaks.

> Self-check: On $p = 23 = 2 \times 11 + 1$, $g_0 = 5$ has order $22$ while $g = 5^2 \equiv 2 \pmod{23}$ has prime order $11$. Does the Legendre symbol of $A = 2^a \bmod 23$ leak the parity of $a$?

> Answer: No. Because $2 \equiv 5^2 \pmod{23}$ is already a square, $2^a \equiv 5^{2a}$ is a quadratic residue for every $a$, so its Legendre symbol is identically $+1$.
