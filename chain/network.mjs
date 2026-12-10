import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { buildCompose, image, localSettings, readHex, readJSON, validatorCount, walletRoles, writeJSON } from "./config.mjs";

const chainDir = dirname(fileURLToPath(import.meta.url));
const repoDir = dirname(chainDir);
const stateDir = join(chainDir, ".state");
const networkDir = join(stateDir, "network");
const metadataFile = join(networkDir, "network.json");
const deploymentFile = join(networkDir, "deployment.json");
const composeFile = join(networkDir, "compose.json");
const template = readJSON(join(chainDir, "qbft.json"));
const chainId = template.genesis.config.chainId;
const balance = `0x${(100n * 10n ** 18n).toString(16)}`;

function run(program, args, { capture = false, env = process.env } = {}) {
  const result = spawnSync(program, args, { cwd: repoDir, env, encoding: "utf8", stdio: capture ? "pipe" : "inherit" });
  if (result.error?.code === "ENOENT") throw new Error(`找不到 ${program}。请参照 chain/README.md 设置运行环境。`);
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const detail = result.stderr?.trim();
    throw new Error(`${program} 退出码 ${result.status}${detail ? `：${detail}` : "。"}`);
  }
  return result.stdout?.trim();
}

function checkDocker() {
  run("docker", ["compose", "version"], { capture: true });
  const engine = run("docker", ["info", "--format", "{{.OSType}}"], { capture: true });
  if (engine !== "linux") throw new Error("请在 Docker Desktop 中切换到 Linux 容器模式。");
}

function compose(args, options) {
  return run("docker", ["compose", "--file", composeFile, ...args], options);
}

function generate(stage, label, count, alloc) {
  const config = structuredClone(template);
  config.blockchain.nodes.count = count;
  config.genesis.alloc = alloc;
  writeJSON(join(stage, `${label}.json`), config);
  const userArgs = typeof process.getuid === "function" ? ["--user", `${process.getuid()}:${process.getgid()}`] : [];
  run("docker", ["run", "--rm", ...userArgs, "--mount", `type=bind,source=${stage},target=/work`,
    "--entrypoint", "/opt/besu/bin/besu", image, "operator", "generate-blockchain-config",
    `--config-file=/work/${label}.json`, `--to=/work/${label}`, "--private-key-file-name=key",
  ]);
  const output = join(stage, label);
  const keys = join(output, "keys");
  const pairs = readdirSync(keys, { withFileTypes: true }).filter((entry) => entry.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));
  if (pairs.length !== count) throw new Error(`Besu 未生成预期的 ${count} 组密钥。`);
  return {
    genesis: join(output, "genesis.json"),
    keys: pairs.map(({ name }) => {
      const address = name.toLowerCase();
      if (!/^0x[0-9a-f]{40}$/.test(address)) throw new Error(`Besu 生成了无效的地址目录：${name}`);
      return { address, privateKey: join(keys, name, "key"), publicKey: join(keys, name, "key.pub") };
    }),
  };
}

function initialize() {
  if (existsSync(metadataFile)) return readJSON(metadataFile);
  if (existsSync(networkDir)) throw new Error("找到了不完整的网络状态。请检查 chain/.state/network。");
  mkdirSync(stateDir, { recursive: true });
  const stage = mkdtempSync(join(stateDir, "init-"));
  console.log("首次启动，正在生成本地测试账户与 QBFT 验证节点。");
  const wallets = generate(stage, "wallets", walletRoles.length, {}).keys;
  const alloc = Object.fromEntries(wallets.map(({ address }) => [address.slice(2), { balance }]));
  const validators = generate(stage, "validators", validatorCount, alloc);
  const ready = join(stage, "network");
  mkdirSync(join(ready, "wallets"), { recursive: true, mode: 0o700 });
  mkdirSync(join(ready, "validator-keys"), { mode: 0o700 });
  copyFileSync(validators.genesis, join(ready, "genesis.json"));
  const metadata = {
    chainId,
    accounts: Object.fromEntries(walletRoles.map((role, i) => {
      writeFileSync(join(ready, "wallets", role), `0x${readHex(wallets[i].privateKey, 64)}\n`, { mode: 0o600 });
      return [role, wallets[i].address];
    })),
    validators: validators.keys.map((key, index) => {
      writeFileSync(join(ready, "validator-keys", `node-${index + 1}`), readHex(key.privateKey, 64), { mode: 0o600 });
      return { address: key.address, publicKey: readHex(key.publicKey, 128) };
    }),
  };
  writeJSON(join(ready, "network.json"), metadata);
  renameSync(ready, networkDir);
  if (dirname(stage) === stateDir && basename(stage).startsWith("init-")) rmSync(stage, { recursive: true });
  return metadata;
}

function prepare(state, settings) {
  if (state.chainId !== chainId) throw new Error("现有创世配置的链 ID 与模板不同，请检查 chain/.state/network。");
  writeJSON(composeFile, buildCompose(networkDir, state, settings));
}

async function rpc(settings, method, params = []) {
  const response = await fetch(settings.rpc, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error(`RPC HTTP ${response.status}`);
  const body = await response.json();
  if (body.error) throw new Error(`${method}: ${body.error.message}`);
  return body.result;
}

async function inspect(settings, metadata) {
  const [actualId, block, peerCount, actualValidators] = await Promise.all([
    rpc(settings, "eth_chainId"), rpc(settings, "eth_blockNumber"), rpc(settings, "net_peerCount"),
    rpc(settings, "qbft_getValidatorsByBlockNumber", ["latest"]),
  ]);
  if (Number(actualId) !== chainId) throw new Error(`RPC 链 ID 为 ${Number(actualId)}，预期为 ${chainId}。`);
  const expectedValidators = metadata.validators.map(({ address }) => address).sort();
  const observedValidators = actualValidators.map((address) => address.toLowerCase()).sort();
  if (observedValidators.join(",") !== expectedValidators.join(",")) throw new Error("RPC 的 QBFT 验证节点与本次初始化结果不同。");
  return { block: Number(block), peers: Number(peerCount), validators: actualValidators.length };
}

async function waitForBlocks(settings, metadata) {
  const deadline = Date.now() + 120_000;
  let previousBlock;
  let last = "RPC 尚未就绪";
  while (Date.now() < deadline) {
    try {
      const status = await inspect(settings, metadata);
      if (status.peers === validatorCount - 1 && previousBlock !== undefined && status.block > previousBlock) return status;
      last = `当前区块 ${status.block}，RPC 节点已连接 ${status.peers} 个节点`;
      previousBlock = status.block;
    } catch (error) {
      last = error.message;
    }
    await setTimeout(1500);
  }
  throw new Error(`等待 QBFT 持续出块超时。${last}。执行 node chain/network.mjs logs 查看节点日志。`);
}

function printStatus(settings, status) {
  console.log(`RPC ${settings.rpc}  Chain ID ${chainId}  区块 ${status.block}  验证节点 ${status.validators}  已连接 ${status.peers}`);
}

async function deployDemo(settings, metadata) {
  printStatus(settings, await inspect(settings, metadata));
  run("forge", ["--version"], { capture: true });
  const env = { ...process.env, FOUNDRY_PROFILE: "private-chain" };
  for (const role of walletRoles) env[`INFERENCE_${role.toUpperCase()}_KEY`] = `0x${readHex(join(networkDir, "wallets", role), 64)}`;
  console.log("正在部署结算合约和透明校验示例，并提交一份本地测试订单。");
  run("forge", ["script", "script/PrivateChainDemo.s.sol:PrivateChainDemo", "--rpc-url", settings.rpc, "--broadcast", "--slow"], { env });
  const broadcast = readJSON(join(repoDir, "broadcast", "PrivateChainDemo.s.sol", String(chainId), "run-latest.json"));
  const settlement = broadcast.transactions.find((tx) => tx.contractName === "InferenceSettlement" && tx.transactionType === "CREATE")?.contractAddress;
  const verifier = broadcast.transactions.find((tx) => tx.contractName === "ExactDemoVerifier" && tx.transactionType === "CREATE")?.contractAddress;
  if (!settlement || !verifier) throw new Error("在交易记录中找不到结算合约或示例验证器。");
  for (const address of [settlement, verifier]) {
    if (await rpc(settings, "eth_getCode", [address, "latest"]) === "0x") throw new Error(`远端链查不到合约字节码：${address}`);
  }
  const receipts = await Promise.all(broadcast.transactions.map((tx) => rpc(settings, "eth_getTransactionReceipt", [tx.hash])));
  if (receipts.some((receipt) => !receipt || Number(receipt.status) !== 1)) throw new Error("至少一笔演示交易未成功确认。");
  const summary = { chainId, rpc: settings.rpc, settlement, verifier, accounts: metadata.accounts, receipts: receipts.map((receipt) => receipt.transactionHash) };
  writeJSON(deploymentFile, summary);
  console.log(`示例订单已在链上完成。\n结算合约 ${settlement}\n演示 Verifier ${verifier}\n交易记录 ${deploymentFile}`);
}

async function main() {
  const [action = "help", ...extra] = process.argv.slice(2);
  if (extra.length) throw new Error("该命令无需额外参数。运行 node chain/network.mjs help 查看用法。");
  const settings = localSettings(process.env);
  if (["help", "--help", "-h"].includes(action)) {
    console.log(`用法 node chain/${basename(fileURLToPath(import.meta.url))} <up|status|demo|logs|down|config>\n  up      初始化并启动四个 QBFT 验证节点，等待出块\n  status  读取链 ID、区块和验证节点\n  demo    部署结算合约并执行本地演示订单（需要 Foundry）\n  logs    查看节点日志\n  down    停止网络并保留链数据\n  config  查看当前启动配置`);
    return;
  }
  if (action === "config") {
    console.log(JSON.stringify({ chainId, validators: validatorCount, image, rpc: settings.rpc, subnet: `${settings.subnet}.0/24` }, null, 2));
    return;
  }
  if (action === "up") {
    checkDocker();
    const metadata = initialize();
    prepare(metadata, settings);
    compose(["config", "--quiet"], { capture: true });
    compose(["up", "-d"]);
    console.log("等待四个验证节点互联并持续出块。");
    printStatus(settings, await waitForBlocks(settings, metadata));
    return;
  }
  if (!["status", "demo", "logs", "down"].includes(action)) throw new Error(`未知命令：${action}`);
  if (!existsSync(metadataFile)) throw new Error("网络尚未初始化。先执行 node chain/network.mjs up。");
  const metadata = readJSON(metadataFile);
  if (action === "status") printStatus(settings, await inspect(settings, metadata));
  else if (action === "demo") await deployDemo(settings, metadata);
  else if (action === "logs") compose(["logs", "--tail", "100"]);
  else compose(["down"]);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
