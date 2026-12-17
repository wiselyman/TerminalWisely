# 端口转发：意图优先（超越 Netcatty）

> 规划中的 0.1.7 文案与布局演进。不改版本号、不打 tag。后端三种 `kind` 已落地；本设计只改「人怎么选、启动后看见什么」。

## 问题

Netcatty 用 Local / Remote / Dynamic 示意图教 SSH 隧道。TerminalWisely 已有会话与可复制地址，却仍用「方式 / Open here」平铺三种技术类型，新手读不懂，熟手也不比 Netcatty 更快连上。

要超越：不问转发种类，问**我要干什么**；启动后**地址是主角**。

## 要保住的旧行为

- 本机桌面没有 Port Forward；SSH Dock 顺序不变。
- 底层仍是 `local` | `remote` | `dynamic`；无 `kind` 的旧规则当作接到本机。
- 同一本机监听端口互斥；Held / Busy 两句提示不变。
- 不自动启动；关窗口不停监听；断开主机会停掉该会话全部转发。
- Host Browser 临时代理独立；其它桌面窗口默认仍 1120×760。
- 不引入示意图向导、Continue / Skip、Start all、搜索栏。
- 复制仍用 `navigator.clipboard.writeText`；按钮高 28px，`flex: 0 0 auto`，非整行蓝色主按钮。

## 用户模型

| Netcatty | TerminalWisely |
|---|---|
| 先认三种隧道图 | 先选一句意图 |
| 填完自己猜连哪 | 启动后给出可复制连接串 + 一句贴到哪 |
| 三种能力平铺 | 默认「用服务器上的服务」；另两个是进阶意图 |

## 点击路径

1. Dock → Port Forward（`DesktopAppWindow`，首选约 640×280，最小约 520×200）。
2. `+` 追加一行；默认意图 = 用服务器上的服务（`local`）。
3. 第一列「做什么 / Goal」选意图（映射到现有 `kind`）：
   - 用服务器上的服务 → `local`
   - 让服务器访问我这台电脑 → `remote`
   - 让本机软件走服务器上网 → `dynamic`
4. 按意图露出字段：
   - `local`：名称、服务器端口、本机端口（本机端口跟随服务器端口直到手改）。
   - `remote`：名称、服务器端口、本机端口；服务器端口旁灰字「仅服务器本机」/ “Server loopback only”。
   - `dynamic`：名称、本机端口；服务器端口禁用或空。
5. 启动 → **同一行下方行内结果卡**（非 Modal、非向导页）：
   - 主行：地址字符串（对比更强）。
   - 副行：告诉人贴到哪里。
   - 旁侧「复制」。
6. 停止 / 删除 / 端口冲突提示位置与现实现一致。

## 文案

### 意图与列标题

| 键 | zh | en |
|---|---|---|
| `portForward.goal` | 做什么 | Goal |
| `portForward.goalLocal` | 用服务器上的服务 | Use a service on the server |
| `portForward.goalRemote` | 让服务器访问我这台电脑 | Let the server reach this computer |
| `portForward.goalDynamic` | 让本机软件走服务器上网 | Browse through the server |

（可弃用或改写旧的 `kind` / `kindLocal` 等键，产品界面不再出现 Open here / 方式。）

### 结果卡

复制内容不变：

- local → `127.0.0.1:{localPort}`
- remote → `127.0.0.1:{remotePort}`（界面句：在服务器上连接 …）
- dynamic → `socks5://127.0.0.1:{localPort}`

副文案：

| 键 | zh | en |
|---|---|---|
| `portForward.hintLocal` | 在本机客户端里填写 | Paste into an app on this computer |
| `portForward.hintRemote` | 在服务器上连接（仅本机环回） | On the server, connect here (loopback only) |
| `portForward.hintDynamic` | 填到浏览器或支持 SOCKS 的客户端 | Paste into a browser or SOCKS client |

空表灰字：`portForward.emptyHint` — zh「选好要做什么，启动后会出现可复制的连接地址」/ en「Pick a goal, start, then copy the address」。

`remote` 字段旁：`portForward.loopbackOnly` — zh「仅服务器本机」/ en「Server loopback only」。

## 界面壳

- 复用 `DesktopAppWindow`、现有表格式、`--tw-*`、28px 控件高度。
- 意图用 `<select data-testid="port-forward-kind">`（值仍是 local|remote|dynamic，便于测试与 invoke）。
- 结果卡为表格下一行 `colSpan`，含 `port-forward-address`、`port-forward-copy`、副文案。
- 禁止：Modal、connection-form、整行蓝按钮、十六进制色、`style={{`、Skip wizard。

## 架构落点

- 不改 Rust `kind` / `tcpip_forward` / SOCKS 指定端口。
- 改：`PortForwardWindow.tsx` / `.css`、en/zh `tools.json`、`modalChrome.test.ts`、e2e `host-desktop`、必要时 `TEST_MATRIX` 一行。
- `portForwardAddress.ts` 与规则持久化不变。

## 成功标准

- 打开窗口，新行默认意图是「用服务器上的服务」/ 对应英文。
- 启动 local 后看见 `127.0.0.1:` 地址 + 副文案 + 复制。
- 界面无 Open here、无向导词；`./scripts/run-all-tests.sh` 通过。
- 真机连回本机、两台服务器抢本机端口仍可不自动化。
