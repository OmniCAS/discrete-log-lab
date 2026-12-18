# Shoup–Nechaev 通用群下界与多目标批量折中

如果一个算法不偷看群元素的底层比特结构，只把群当作提供“乘法”与“相等比较”的黑盒，它求解阶为素数 $\ell$ 的循环群离散对数究竟能有多快？

## Shoup 定理（1997）：$\Omega(\sqrt{\ell})$ 是不可逾越的信息论铁律

在 Victor Shoup 的**通用群模型（Generic Group Model, GGM）**中，群元素 $\mathbb{Z}/\ell\mathbb{Z}$ 通过随机单射编码 $\sigma: \mathbb{Z}/\ell\mathbb{Z} \hookrightarrow \{0,1\}^m$ 交给算法。算法初始拿到 $\sigma(1)$ 与 $\sigma(x)$，每次调用群谕示机可计算 $\sigma(a \pm b \bmod \ell)$。

**定理（Nechaev 1994 / Shoup 1997）**：任何在素数阶 $\ell$ 通用群中执行至多 $T$ 次群运算的随机算法，恢复均匀随机指数 $x \in \mathbb{Z}/\ell\mathbb{Z}$ 的成功概率不超过
$$\Pr[\text{求出 } x] \le \frac{\binom{T + 2}{2}}{\ell} \approx \frac{T^2}{2\ell}.$$

**证明直觉（施瓦茨-齐佩尔多项式碰撞引理）**：第 $k$ 次查询产生的编码句柄实质对应某个已知一次多项式 $L_k(X) = a_k + b_k X \in \mathbb{F}_\ell[X]$ 在秘密点 $x$ 处的值。只要没有任何两次查询发生碰撞 $L_i(x) = L_j(x)$，谕示机返回的就只是一串彼此独立的均匀随机比特串，对 $x$ 提供的信息量严格为零（仅排除掉至多 $\binom{T+2}{2}$ 个根）！而对任意固定 $i \ne j$，非零一次多项式 $L_i(X) - L_j(X)$ 在随机 $x \in \mathbb{F}_\ell$ 处取零的概率恰为 $1/\ell$。由联合界，$T$ 步内发生至少一次碰撞的概率不超过 $\binom{T+2}{2}/\ell$。要想成功概率达到常数 $1/2$，**必须执行 $T = \Omega(\sqrt{\ell})$ 次群运算**。

这说明 [Shanks BSGS](#/algorithm/bsgs) 与 [Pollard $\rho$](#/algorithm/pollard-rho-dl) 的 $\Theta(\sqrt{\ell})$ 复杂度在所有不利用特定域表示的算法中**已经达到了信息论最优**！

## 多目标批量离散对数与预处理折中

在真实协议评估中，还需要关注通用群下界的两个精妙变体：
1. **多目标批量攻击（Multi-Target DLP）**：若攻击者面对同一条 256 位曲线上的 $M$ 个用户公钥 $Q_1 = [x_1]P, \dots, Q_M = [x_M]P$：
   - 只求攻破**其中任意一个**用户：期望步数仍为 $\Theta(\sqrt{\ell})$（并非 $\sqrt{\ell / M}$，因为不同目标之间的游走可与单条主链碰撞，仔细设计区分点可将首个攻破降至 $O(\sqrt{\ell})$ 常数级但无法压垮全群，而**攻破全部 $M$ 个用户**只需 $O(\sqrt{M \cdot \ell})$ 总步数，平摊每个用户仅 $O(\sqrt{\ell / M})$！）；
2. **Corrigan-Gibbs & Kogan 预处理下界（EUROCRYPT 2018）**：若攻击者预先针对固定基点 $P$ 花费离线时间做任意编码成 $S$ 比特表的预处理，再在线花 $T$ 步求新目标 $Q = [x]P$，则通用群下界严格满足
   $$S \cdot T^2 = \Omega(\ell)$$
   （且 Mihalcik / Lee 算法以 $S$ 个预处理检查点配合在线 Kangaroo 游走恰好达到 $T = \tilde{O}(\sqrt{\ell / S})$ 紧上界！）。因此对 P-256（$\ell \approx 2^{256}$），即便攻击者拥有 $S = 2^{80}$ 字节的全球级存储表，每次在线破解仍需 $T \approx \sqrt{2^{256 - 80}} = 2^{88}$ 次群加，依然遥不可及。
