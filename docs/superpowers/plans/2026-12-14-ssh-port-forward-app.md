# SSH 端口转发应用

> 本功能是规划中的 **0.1.7**。当前版本号仍是 0.1.6。本计划只加应用，不改版本号、不打 tag。发版另走与 [2026-12-11-release-0.1.6.md](./2026-12-11-release-0.1.6.md) 相同的发布计划。

## 要保住的旧行为

- 本机 Dock 顺序仍是 `terminal`、`aiLocal`、`filewisely`，不出现端口转发。
- SSH Dock 原有顺序不变，新图标加在工作台之后：`files`、`processes`、`browser`、`terminal`、`aiLinux`、`filewisely`、`portforward`。
- Host Browser 仍用自己的临时端口隧道和 `SocksBridge`。端口转发不共用、不关掉浏览器的桥。
- 关掉端口转发窗口不关闭 SSH、终端或浏览器。
- 已有 `TcpTunnel` 绑定端口 `0` 的行为不变。

## 架构

- 监听与占用登记落在 Rust。[src-tauri/src/ssh/tunnel.rs](../../../src-tauri/src/ssh/tunnel.rs) 增加按指定端口绑定、并走已验证的 SOCKS 中继。浏览器那条临时端口路径不动。
- 新文件 `src-tauri/src/ssh/port_forward.rs`：每条转发自有 `SocksBridge`（从 [src-tauri/src/session/mod.rs](../../../src-tauri/src/session/mod.rs) 的 `ssh_handle` 启动），不碰浏览器的桥。
- `PortForwardRegistry` 放在会话管理旁。键是本地端口，值是会话 id、用户可见的服务器名、远程地址和端口。`SessionManager::close` 先停掉该会话的转发再关会话。
- 命令：`port_forward_start`、`port_forward_stop`、`port_forward_list`。启动前先查登记；被占用返回持有者。登记通过后再 `bind`。系统里已有别的程序占着该端口时，返回另一条错误，不把它说成某台服务器。
- 前端规则在 `src/lib/portForwardRules.ts`，键是已有的 `savedServerKey`（`username@host:port`，即标签上的 `server_id`）。没有 `server_id` 的连接只在本次会话里有效。
- 窗口是 `src/components/desktop/PortForwardWindow.tsx`，挂在 [src/App.tsx](../../../src/App.tsx) 里与进程管理器相同的位置，壳用 `DesktopAppWindow`。
- `DesktopAppId` 增加 `portforward`，在 [src/stores/desktopStore.ts](../../../src/stores/desktopStore.ts) 的 `launchApp` 里与终端同一支（只开窗口，不另建 SSH）。

## 设计

界面已改为紧凑表格，见 [2026-12-14-port-forward-table.md](./2026-12-14-port-forward-table.md)。窗口初始 560×200。主界面列是名称、主机端口、本地端口，表后的加号追加一行。不再用对话框。

每行有启动、停止、删除。启动被拒绝时，行上写出原因：

- 另一台或本台已在听这个本地端口：「本地端口 3306 已被 db-prod 占用」。
- 本机别的程序占着：「本地端口 3306 已被其他程序占用」。
- 这台主机还没连上：启动不可用，空状态说明先连上这台服务器。

颜色、字号、圆角只用已有 `--tw-*`。Dock 图标沿用 `WorkspaceToolIcons` 的线框风格，`currentColor`，不写死色值。

只做本地转发（`ssh -L`）：本机 `127.0.0.1:本地端口` → 经当前 SSH 会话连到服务器眼里的 `远程地址:远程端口`。远程地址默认 `127.0.0.1`。不做远程转发，不做动态 SOCKS 应用。应用只出现在 SSH 桌面 Dock。转发复用已连接会话，不另开一次 SSH。规则按 `user@host:port` 记在本地；不自动启动。关窗口不停监听；断开这台主机会停掉它的监听。限制的是正在监听的本地端口。同一本地端口同一时刻只能有一条转发。停掉或断开后端口释放。仅保存、未启动的规则不占端口。

## 编码

1. Rust 登记：第二台服务器、同一台服务器的第二条转发，都不能占用已监听的本地端口；停止或会话关闭后可以再次占用。系统端口占用与「已被某服务器占用」是两种错误。
2. 指定本地端口的隧道与三个命令；`session.close` 释放该会话的端口。浏览器临时隧道保持通过。
3. 前端规则存取与冲突文案的单元测试，然后实现。冲突以 Rust `port_forward_list` 为准，表单在请求前用这份列表先提示。
4. Dock 目录、`desktopStore`、窗口、中英文文案、图标。先改 Dock 测试，再改目录。窗口样式断言补进 `modalChrome`：复用 `DesktopAppWindow`、`Modal`、`form-row`，不新增宽度或色值。
5. Playwright：SSH 桌面能看到 `dock-app-portforward`，本机桌面看不到；打开窗口看到空状态。跨服务器拒绝由 Rust 测试覆盖，不在 E2E 里连两台真机。

计划没写的行为不加。不往 `capabilities.yaml` 加软件名，不做场景特判。

## 测试

完成前要看到本次 `./scripts/run-all-tests.sh` 通过，并包含 `node scripts/check-no-agent-hardcoding.mjs`。界面路径用现有 Playwright 走 Dock 与空窗口。真机上「连上两台服务器、先后启动同一个本地端口」不在自动化里。
