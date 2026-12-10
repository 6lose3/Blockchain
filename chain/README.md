# 本地 QBFT 私有链

需要 Node.js 20 或更新版本、已启动的 Docker Desktop 或 Docker Engine，以及 Docker Compose v2。Windows 使用 Linux 容器模式。首次运行需要拉取 Besu 镜像。

从仓库根目录启动。

```sh
node chain/network.mjs up
```

启动器生成创世块、四个验证节点和三个带测试余额的账户，配置节点白名单，通过 Docker Compose 启动 QBFT 网络。成功后会打印 RPC、链 ID、区块高度、验证节点数及已连接的对等节点数。启动检查要求四个预期身份出现在验证节点名单中，RPC 节点连接另外三个节点，并观察到区块高度增长。

| 设置 | 默认值 |
| --- | --- |
| RPC | `http://127.0.0.1:8545` |
| 链 ID | `78441`（十六进制 `0x13269`） |
| 共识 | Besu QBFT，4 个验证节点 |
| 区块周期 | 2 秒 |
| 容器子网 | `172.30.87.0/24` |
| EVM 规则 | London |

## 验证与停止

```sh
node chain/network.mjs status
node chain/network.mjs logs
node chain/network.mjs down
```

若端口冲突，设置 `INFERENCE_RPC_PORT`。若 Docker 子网重叠，设置 `INFERENCE_SUBNET` 为 IPv4 `/24` 网段的前三段。修改子网前先运行 `down`，后续命令使用相同的端口和子网设置。`down` 保留生成的创世配置、链数据和账户。

## 部署合约并走完一份订单

网络启动后，安装 [Foundry](https://getfoundry.sh/introduction/installation/) 并确认 `forge --version` 可以执行。首次编译需要 Solidity 0.8.30。

```sh
node chain/network.mjs demo
```

演示部署 `InferenceSettlement` 及示例 `ExactDemoVerifier`，登记示例模型，使用生成的测试账户完成托管、推理校验、记账和提款。脚本检查合约字节码和交易回执，将地址和交易哈希写入 `chain/.state/network/deployment.json`。

示例 Verifier 读取公开的输入见证并精确重算一个两输入线性模型。它用于打通真实 EVM 交易和支付流程。零知识 Verifier 适配器及 CPU 随机投影实验属于各自独立的实现阶段。

验证节点间通信限定在节点白名单内，RPC 只绑定到本机。该网络的测试账户密钥由本机生成，存放于已忽略的 `chain/.state/`。该目录含密钥，不随代码分发。

参考 [Besu QBFT 网络](https://docs.besu-eth.org/private-networks/tutorials/qbft) 和 [节点权限配置](https://docs.besu-eth.org/private-networks/how-to/use-local-permissioning)。
