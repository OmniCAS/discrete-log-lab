# 二维量子隐子群的经典 GPU / Julia 状态模拟极限

整数分解的 Shor 算法使用**一个**宽度约 $2b$ 比特的控制寄存器探测周期函数 $f(u) = a^u \bmod N$；而离散对数的 Shor 算法为什么需要**两个**并排的控制寄存器 $|u\rangle|v\rangle$ 与二维量子傅里叶变换（2D-QFT）？用经典 GPU 或多核 CPU 模拟它时，算力墙又卡在哪里？

## 从一维周期到二维隐子群正交格

设循环群 $G = \langle g \rangle$ 的阶为 $\ell$，给定目标 $h = g^x$。定义二元群同态映射
$$f: \mathbb{Z}_\ell \times \mathbb{Z}_\ell \to G,\qquad f(u, v) = g^u \cdot h^v = g^{u + x v}.$$
注意 $f(u_1, v_1) = f(u_2, v_2)$ 当且仅当 $(u_1 - u_2, v_1 - v_2)$ 落在**一维隐藏子群**
$$H = \{(u, v) \in \mathbb{Z}_\ell^2 : u + x v \equiv 0 \pmod{\ell}\} = \langle (-x, 1) \rangle$$
之中！

```figure shor-2d-ridge
```

1. **陪集投影坍缩**：在两个维度各为 $Q = 2^m \ge \ell$ 的控制寄存器上制备均匀叠加并纠缠目标寄存器 $\frac{1}{Q}\sum_{u,v=0}^{Q-1} |u, v\rangle |g^u h^v \bmod p\rangle$。测量目标寄存器观测到某个群元 $g^c$ 后，控制寄存器瞬间坍缩到直线陪集 $\{(u, v) : u + x v \equiv c \pmod{\ell}\}$ 的相干叠加态。
2. **二维傅里叶对偶脊（Dual Ridge）**：对控制寄存器施加 $\mathrm{QFT}_Q \otimes \mathrm{QFT}_Q$，复振幅为
   $$\hat{\psi}(k_1, k_2) = \frac{1}{Q\sqrt{|C|}} \sum_{(u,v) \in C} \exp\!\left(-\frac{2\pi i}{Q}(k_1 u + k_2 v)\right).$$
   代入 $u \equiv c - x v \pmod{\ell}$，含 $v$ 的相位项变为 $\exp\!\left(-\frac{2\pi i}{Q}(k_2 - x k_1) v\right)$！当且仅当频率对 $(k_1, k_2)$ 落在正交对偶格直线
   $$\frac{k_2}{Q} - x \frac{k_1}{Q} \approx 0 \pmod 1 \iff m_2 \equiv x \cdot m_1 \pmod{\ell}$$
   上时，所有陪集点发生**相长干涉**；偏离该直线的频率则因相消干涉趋近于零！

## 经典模拟的四重架构对照（浏览器 vs Recall GPU vs Julia SIMD）

与一维分解可以通过 Parker–Plenio 半经典傅里叶把控制寄存器压回 **1 个回收比特**类似，二维离散对数虽然在理想电路上需要 $Q \times Q$ 网格，但在经典全态模拟中呈现出鲜明的硬件分水岭：

| 模拟后端 | 核心机制 | 内存复杂度 | Recall 实测吞吐与规模边界 |
|---|---|---|---|
| **浏览器 `BigInt` + JS 2D-FFT** | 陪集稀疏折叠 + 双轴基-2 Cooley–Tukey 复状态向量 | $O(Q^2)$ 双精度复数 | $Q \le 128$（$16,384$ 复振幅）毫秒级交互，零服务器依赖 |
| **Recall `CuPy` GPU (RTX 2080 Ti)** | CUDA 设备端外积陪集掩码 `(g[:,None]*h[None,:])%p` + `cupy.fft.fft2` | 显存 $8 Q^2$ 字节（`complex64`） | **$Q = 2048$（$4.19 \times 10^6$ 复振幅，22 量子控制比特 + 16 目标比特）仅需百毫秒级** |
| **Recall `Julia 1.11` 32T SIMD** | `Base.Threads.@threads` 32 核并行陪集填充与原位行/列基-2 FFT | 主存 $16 Q^2$ 字节（`ComplexF64`） | 零重型包冷启动 `< 0.8s`，$Q = 1024$（百万振幅）亚秒完成 |
| **Regev 多维对偶相位格规约** | 采样多次低维量子对偶向量 $(k_1, k_2)$ 并用 Gauss/LLL 二维晶格规约消噪 | $O(d^2)$ 格基矩阵 | 展示容错电路门数从 $O(b^3)$ 降至亚二次多维采样的后处理原理 |

现在即可前往[在线实验台](#/lab)，把执行端切换为「Recall 服务器原生计算」，亲手在 RTX 2080 Ti GPU 与 Julia 32 核上对比 `q_shor_2d` 求解 13 位素数（$p = 4099$）离散对数的真实干涉频谱峰值！
