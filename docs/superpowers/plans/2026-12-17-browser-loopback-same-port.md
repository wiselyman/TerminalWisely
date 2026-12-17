# Host Browser 回环地址优先同端口

**Goal:** 在 Host Browser 里打开 `http://127.0.0.1:18080/` 时，本机隧道优先用同一个端口 `18080`，请求里的 `Host` 与地址栏一致，避免远端按 Host 校验后返回 `local host names only`。

## 要保住的旧行为

- 回环 URL 仍走本地 TCP tunnel → SOCKS → 远端回环端口；地址栏仍显示用户输入的原端口（`display_url_for_bar` 映射不变）。
- 同一会话、同一 `(远端主机, 远端端口)` 复用已有隧道，不重复开。
- 本机该端口已被占用时仍能打开页面（回退到临时端口），不报错。
- 非回环 URL 仍只走 HTTP proxy / SOCKS，不开隧道。

## 架构

- `ssh/tunnel.rs`：新增 `TcpTunnel::start_via_socks_preferring`，先试绑 `127.0.0.1:<远端端口>`，`AddrInUse` 再用临时端口。
- `browser.rs::webview_url_for` 改调新函数。其余映射/allow_local_port 不动。
- 依赖方向：browser → tunnel，不新增模块。

## 设计

- 用户路径不变：地址栏输入回环地址回车。
- 成功：页面照常显示；失败文案不变。
- 不新增界面。

## 测试

- 会失败：Rust `tunnel` 测试——首选端口空闲时 `local_port == 首选`；被占用时回退到另一个端口且不报错。
- `./scripts/run-all-tests.sh` 通过。真机 5090-remote 上的 18080 服务不在自动化里。
