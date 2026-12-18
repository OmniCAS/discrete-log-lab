# 离散对数与密钥交换 · Discrete Logarithm & Diffie–Hellman Lab (`OmniCAS/discrete-log-lab`)

面向**有限循环群离散对数（DLP / ECDLP）**与**Diffie–Hellman 密钥交换协议族（FFDHE / ECDH / X25519）**的双语研究知识库、密码分析沙盒与双栈在线实验平台，与姊妹站[整数分解](https://int-fac.lookeng.cn/)及[现代密码学](https://crypt.lookeng.cn/)构成代数公钥密码分析的对称双柱。

## 核心模块

- **四层全景体系导图（`#/map`）**：串联底层循环群与曲线自同态、中层离散对数求解引擎、上层 DH/ECDH/签名协议及后量子混合迁移边界。
- **12 项经典 / 椭圆曲线 / 量子算法与渐近复杂度天梯（`#/algorithms`）**：涵盖试乘、Shanks BSGS、Pollard $\rho$、Pollard Kangaroo 袋鼠区间法、Pohlig–Hellman 子群分解、素域指标演算、数域筛离散对数（NFS-DL）、小特征扩域准多项式筛（FFS）、椭圆曲线 ECDLP、MOV 配对归约、Smart–Satoh–Araki 反常曲线 $p$-进对数与量子 Shor 二维隐子群（2D-QFT + Regev 晶格规约）。
- **DH / ECDH 协议与降级攻击沙盒（`#/dh`）**：实时复算安全素数握手、小子群限制攻击、Logjam 预计算矩阵秒破新会话与反常椭圆曲线 $p$-进提升攻击。
- **标准挑战题库与随机出题器（`#/problems`）**：16–64 位安全素数、光滑阶陷阱、有界区间、椭圆曲线与量子 2D-Shor 基准题。
- **双端在线实验台（`#/lab`）**：浏览器 Web Worker 精确 `BigInt` 求解器 + Recall 原生计算服务（`CuPy` GPU 二维 QFT、`Julia` 32 核 SIMD 与多核经典引擎）。

## 构建与校验

```bash
npm run check   # Lean 4 声明抽取校验 + 中英双语对称与无残留 TeX 检查 + 前端与 Python 全量测试
npm run build   # 生成零外部依赖静态产物至 dist/
```

## 许可

代码与文字采用 [MIT License](LICENSE)。
