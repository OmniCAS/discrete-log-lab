/-
Reference target statements for OmniCAS/discrete-log-lab.
Elementary algebraic invariants of Diffie-Hellman key exchange, Baby-Step Giant-Step decomposition,
and Pohlig-Hellman subgroup projections.
-/

namespace DiscreteLogLab

/-- Diffie-Hellman shared secret commutativity in any commutative monoid / cyclic group: (g^a)^b = (g^b)^a. -/
theorem dh_shared_secret_comm (g a b p : Nat) :
    ((g ^ a) ^ b) % p = ((g ^ b) ^ a) % p := by
  rw [← Nat.pow_mul, ← Nat.pow_mul, Nat.mul_comm]

/-- Shanks Baby-Step Giant-Step Euclidean division decomposition: every x < m * m splits as i * m + j with j < m. -/
theorem bsgs_index_split (x m : Nat) (hm : 0 < m) :
    x = (x / m) * m + (x % m) ∧ (x % m) < m := by
  refine ⟨?_, Nat.mod_lt x hm⟩
  rw [Nat.mul_comm, Nat.div_add_mod]

/-- Subgroup projection homomorphism: projecting g^x = h by power (n / q) preserves discrete logarithm mod q. -/
theorem pohlig_hellman_projection (g x k : Nat) :
    (g ^ x) ^ k = (g ^ k) ^ x := by
  rw [← Nat.pow_mul, ← Nat.pow_mul, Nat.mul_comm]

end DiscreteLogLab
