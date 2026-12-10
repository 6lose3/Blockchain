# CPU 实验复跑说明

运行包无需安装 Go、GPU、Docker 或链节点。解压后用终端进入目录，选择对应平台的命令。完整实验通常在几十秒内完成，实际时间取决于 CPU。

| 平台 | 命令 |
| --- | --- |
| Windows x64 | `.\cpu-demo-windows-amd64.exe -json results.json` |
| Linux x64 | `chmod +x cpu-demo-linux-amd64 && ./cpu-demo-linux-amd64 -json results.json` |
| macOS Apple Silicon | `chmod +x cpu-demo-darwin-arm64 && ./cpu-demo-darwin-arm64 -json results.json` |
| 源码，Go 1.24+ | `go run ./cmd/cpu-demo -json results.json` |

Windows 命令使用 PowerShell。默认随机种子为 `20261210`，每个轮数各运行 50,000 次正确输入和 50,000 次错误输入。要改种子，追加 `-seed 20261211`。可用 `-trials 1000 -repeats 3 -window 10ms` 快速预览。比较组员的 CPU 用时，使用相同参数并保留各自的 `results.json`。同种子复现同一批输入和漏检计数，独立种子可继续积累统计证据。

## 测量内容

- **识别演示**。用七段数字模板构造线性分类器。模型 A 和 B 均预测数字 7，目标类别分数分别为 7 和 8。按模型 A 检查完整分数，验证器接受 A、拒绝 B。
- **CPU 开销**。在有限域 F₆₅₅₂₁ 上，比较逐项重算 `WX` 与随机投影检查 `W(Xr) = Yr`。权重矩阵为 64×128，批大小为 8、32 或 128。每次使用固定的正确结果，随机法计入随机位生成和投影。预热后交替测量两种方法，各取 11 个窗口，每个窗口至少 40 毫秒。报告每批耗时中位数和 `1 − 投影耗时 / 重算耗时`。
- **漏检率**。每次固定一个有一项分数错误的批次，再独立生成二元随机向量。正确批次应始终通过。错误批次通过全部 `k` 轮的概率至多为 `2⁻ᵏ`，本实验使用达到该上界的单项错误。报告错误通过次数、观察比例和 Wilson 95% 区间。

每个批次都接受检查。随机向量投影覆盖该批次的矩阵等式。证明漏检上界要求先固定提供者的声明，再独立产生不可预测的挑战。CPU 复跑使用固定种子模拟这种取样顺序，便于复核数据。

实验测量的是线性关系校验内核。迁移至 zkML 后，witness 生成、证明生成、链上 gas 和端到端时延需要分别测量。七段模板用于演示模型替换，CPU 计时使用可控制规模的合成矩阵。

随机矩阵乘法验证的参考资料见 [MIT 6.046J 第 6 讲](https://ocw.mit.edu/courses/6-046j-design-and-analysis-of-algorithms-spring-2015/resources/lecture-6-randomization-and-matrix-multiplication/)。
