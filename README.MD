# 可验证 AI 推理协议

《区块链导论》第五组期末项目，延续期中《面向智能合约的可验证 AI 推理》。我们设计一套可独立部署、可由第三方接入的协议。应用可以发起推理订单，模型服务商可以接单并提交证明，智能合约根据验证结果结算。

## 启动私有链

先启动 Docker，再从仓库根目录运行下列命令。

```sh
node chain/network.mjs up
```

默认 RPC 为 `http://127.0.0.1:8545`，链 ID 为 `78441`。启动器生成四个 Besu QBFT 验证节点并等待它们互联出块。安装 Foundry 后，运行 `node chain/network.mjs demo` 可部署合约并发送一份本地测试订单。详见 [私有链运行说明](chain/README.md)。课程汇报入口为 [report/index.html](report/index.html)。

## 协议角色

| 角色 | 职责 |
| --- | --- |
| User | 选择模型和 Provider，提交输入承诺及订单条件，由合约托管款项。 |
| Router | 提供模型服务发现和报价查询，可转发请求。User 也可以直接接入 Provider。 |
| Provider | 接收输入，执行推理，生成证明并提交结果。 |
| Verifier | 验证证明及其公开输入。首版由链上验证合约实现，结算合约依据验证结果付款。 |

## 履约流程

1. User 经 Router 或直接选择 Provider，创建订单。订单固定模型版本、输入承诺、收款方、金额和截止时间。原始输入在链下交付给 Provider。
2. Provider 执行推理并生成证明。Verifier 使用订单模型版本对应的验证密钥，并校验绑定到该订单的公开输入，包括输入承诺和结果。
3. 结算合约检查订单状态和期限，验证通过后向订单收款方付款一次。超时未完成的订单可退款。

## 部署与首版交付

- **协议规范**。见 [可验证 AI 推理协议 v0](protocol/v0.md)，包括消息格式、合约接口、模型版本与验证密钥的绑定规则，以及订单状态，供第三方实现兼容的客户端、Router 或 Provider。
- **参考实现**。交付订单与结算合约、证明验证合约、示例客户端、Router 和 Provider，并提供直接接入 Provider 的示例。
- **私有链部署**。首版计划使用支持权限管理的 EVM 私有链，并提供可复现的网络配置、合约部署脚本和接入说明。协议格式和部署配置独立维护。各实例的交易权限由网络或合约配置决定。
- **手写数字演示**。用真实证明展示指定模型履约付款，以及替换模型即使返回相同数字也无法通过该订单的校验。演示使用测试余额。

## 当前实现

- [`src/InferenceSettlement.sol`](src/InferenceSettlement.sol) 实现模型登记、订单托管、按模型验证、履约记账、超时退款及提款。使用 `forge build` 编译结算合约。Verifier 适配器须实现 [`IInferenceVerifier`](src/IInferenceVerifier.sol)。
- [`demo/README.md`](demo/README.md) 提供 CPU 复跑说明。`go run ./cmd/cpu-demo -json results.json` 比较线性核验的开销和漏检率，包含同标签模型替换样例。

仓库包含四节点私有链启动器和透明验证器的链上演示脚本。完整 zkML Verifier 及独立 Router、Provider 服务仍在设计中。
