import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const image = "hyperledger/besu:26.11.0";
export const validatorCount = 4;
export const walletRoles = ["deployer", "user", "provider"];

export function readJSON(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

export function writeJSON(path, data) {
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
}

export function readHex(path, length) {
  let hex = readFileSync(path, "utf8").trim().replace(/^0x/i, "");
  if (length === 128 && hex.length === 130 && hex.startsWith("04")) hex = hex.slice(2);
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length !== length) throw new Error(`无效的密钥文件格式：${path}`);
  return hex.toLowerCase();
}

export function localSettings(env) {
  const port = Number(env.INFERENCE_RPC_PORT ?? "8545");
  const subnet = env.INFERENCE_SUBNET ?? "172.30.87";
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("INFERENCE_RPC_PORT 必须在 1–65535 之间。");
  const octets = subnet.split(".");
  if (octets.length !== 3 || octets.some((part) => !/^(0|[1-9]\d{0,2})$/.test(part) || Number(part) > 255)) {
    throw new Error("INFERENCE_SUBNET 应是 IPv4 /24 的前三段，例如 172.30.87。");
  }
  return { port, subnet, rpc: `http://127.0.0.1:${port}` };
}

function mount(source, target, readOnly = true) {
  return { type: "bind", source, target, read_only: readOnly, bind: { create_host_path: false } };
}

export function buildCompose(directory, metadata, settings) {
  const peers = metadata.validators.map((validator, index) => ({
    ...validator, index: index + 1, ip: `${settings.subnet}.${11 + index}`,
  }));
  for (const peer of peers) peer.enode = `enode://${peer.publicKey}@${peer.ip}:30303`;
  const enodes = peers.map((peer) => peer.enode);
  const data = join(directory, "data");
  mkdirSync(data, { recursive: true });
  const services = Object.fromEntries(peers.map((peer) => {
    const name = `validator-${peer.index}`;
    const nodeData = join(data, name);
    mkdirSync(nodeData, { recursive: true });
    const staticNodes = join(directory, `${name}-static-nodes.json`);
    writeJSON(staticNodes, peers.filter((other) => other !== peer).map((other) => other.enode));
    const service = {
      image,
      entrypoint: ["/opt/besu/bin/besu"],
      command: [
        "--genesis-file=/network/genesis.json", "--data-path=/data", "--node-private-key-file=/network/node.key",
        `--network-id=${metadata.chainId}`, `--p2p-host=${peer.ip}`, "--p2p-port=30303", "--discovery-enabled=false",
        "--static-nodes-file=/network/static-nodes.json", "--permissions-nodes-config-file-enabled",
        "--permissions-nodes-config-file=/network/permissions_config.toml",
      ],
      environment: { JAVA_OPTS: "-Xms192m -Xmx512m" },
      volumes: [
        mount(join(directory, "genesis.json"), "/network/genesis.json"),
        mount(staticNodes, "/network/static-nodes.json"),
        mount(join(directory, "permissions_config.toml"), "/network/permissions_config.toml"),
        mount(join(directory, "validator-keys", `node-${peer.index}`), "/network/node.key"),
        mount(nodeData, "/data", false),
      ],
      networks: { qbft: { ipv4_address: peer.ip } },
    };
    if (typeof process.getuid === "function") service.user = `${process.getuid()}:${process.getgid()}`;
    if (peer.index === 1) {
      service.ports = [`127.0.0.1:${settings.port}:8545`];
      service.command.push("--rpc-http-enabled", "--rpc-http-host=0.0.0.0", "--rpc-http-port=8545",
        "--host-allowlist=127.0.0.1,localhost", "--rpc-http-api=ETH,NET,WEB3,QBFT");
    }
    return [name, service];
  }));
  writeFileSync(join(directory, "permissions_config.toml"), `nodes-allowlist = ${JSON.stringify(enodes)}\n`);
  const project = createHash("sha256").update(directory).digest("hex").slice(0, 8);
  return {
    name: `inference-qbft-${project}`,
    services,
    networks: { qbft: { driver: "bridge", ipam: { config: [{ subnet: `${settings.subnet}.0/24` }] } } },
  };
}
