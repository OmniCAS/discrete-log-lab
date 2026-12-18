# 从指标演算到数域筛：光滑理想与模 ℓ 稀疏消元

为什么在通用群黑盒里需要 $\Omega(\sqrt{p})$ 步的离散对数，一旦回到素域 $\mathbb{F}_p^\times$ 就能降到亚指数 $L_p[1/2]$ 乃至 $L_p[1/3]$？答案只有一句话：**整数环 $\mathbb{Z}$ 与代数整数环 $\mathcal{O}_K$ 拥有唯一素理想分解，而任意群没有。**

## 第一跳：二维有理重构将光滑目标从 $p$ 压缩到 $\sqrt{p}$

在朴素指标演算中，人们随机取指数 $t$，检查正余数 $w = g^t \bmod p \in [1, p-1]$ 能否完全分解在因子基 $\mathcal{F} = \{r \le B\}$ 上。当 $p$ 有 64 位或 512 位时，$w$ 的大小接近 $p$，光滑概率极低。

改进的关键是考虑二维同余格
$$\Lambda_t = \{(u, v) \in \mathbb{Z}^2 : u \equiv w \cdot v \pmod p\},\qquad \det(\Lambda_t) = p.$$
由 Minkowski 凸体定理与 Gauss 二维格基规约（等价于半程扩展欧几里得算法），我们总能在 $O(\log^2 p)$ 时间内求出短基向量 $(u_0, v_0), (u_1, v_1)$，使 $|u_0|, |v_0| \le \sqrt{p}$。一旦 $|u_0|$ 与 $|v_0|$ **同时**是 $B$-光滑数：
$$g^t \equiv \frac{u_0}{v_0} = \pm \prod_{r_i \le B} r_i^{e_i(u_0) - e_i(v_0)} \pmod p,$$
两边取以 $g$ 为底的离散对数，立刻得到一条关于未知向量 $L_i = \log_g r_i$ 的模 $p - 1$ 齐次线性方程！由于两个 $\sqrt{p}$ 大小的整数同时 $B$-光滑的概率远高于单个 $p$ 大小的整数光滑的概率（因为 $2 \cdot (\frac{1}{2}u)\ln(\frac{1}{2}u) < u \ln u$），仅此一步就在实战中带来数量级的提速。

## 第二跳：从有理整数升级到双代数数域（NFS-DL）

要想从 $L_p[1/2]$ 跨入 $L_p[1/3]$，必须让待检验光滑性的范数指数再降一阶。NFS-DL（Gordon 1993，Schirokauer 1993，Joux–Lercier 2003）构造两个不可约整系数多项式 $f(X), g(X) \in \mathbb{Z}[X]$，使其结式满足 $\operatorname{Res}(f, g) = \pm p$（从而在 $\mathbb{F}_p$ 中共享公共根 $m$）。这就搭起了两条从多项式环通往 $\mathbb{F}_p$ 的交换同态桥：
- 有理/代数侧 1：$\mathbb{Z}[\alpha] \to \mathbb{F}_p,\quad \alpha \mapsto m$；
- 代数侧 2：$\mathbb{Z}[\beta] \to \mathbb{F}_p,\quad \beta \mapsto m$。

对互素小整数对 $(a, b)$，$a - b\alpha$ 与 $a - b\beta$ 在两侧的模 $p$ 投影**相等**（都是 $a - b m \bmod p$）！当两侧的代数范数 $N_f(a - b\alpha)$ 与 $N_g(a - b\beta)$ 同时分解为小素理想乘积时，理想虚对数（Virtual Logarithms）之差模大素数阶 $\ell$ 构成一条稀疏行。

## 两个分解算法里不存在的独有难关

1. **单位群与类群障碍（Schirokauer 映射）**：在数域 $\mathbb{Q}(\alpha)$ 中，两个主理想分解相同只说明元素相差一个代数单位 $\varepsilon \in \mathcal{O}_K^\times$（不等于直接相等！）。Schirokauer 引入 $\ell$-进对数商映射 $\lambda_j(\gamma) = \frac{\gamma^{\epsilon} - 1}{\ell} \bmod \ell$，把单位群指数显式做成矩阵右侧的几个稠密附加列，才无需计算数域基本单位就能严格消去单位干扰。
2. **个体对数下降树（Special-$q$ Descent）**：解完稀疏矩阵只拿到小素理想的虚对数，真正要求的目标 $h \in \mathbb{F}_p^\times$ 并不在因子基里！必须先做随机幂有理重构 $h \cdot g^s \equiv u/v \pmod p$ 把 $h$ 拆成中号素数 $q_{\text{mid}}$，再以每个 $q_{\text{mid}}$ 为 Special-$q$ 格筛根节点逐层向下分裂，直到整棵下降树的叶子全部落入因子基小素理想。
