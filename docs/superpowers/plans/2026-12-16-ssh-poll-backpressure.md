# SSH 采集背压与轻量脚本

**Goal:** 低配板上主机状态 / 进程 / 端口轮询不再叠飞、不再拖垮 CPU；脚本本身减负。

## 要保住的旧行为

- 状态栏仍显示 CPU / 内存 / 负载等；进程管理仍能列出进程与端口。
- GNU `ps` / `ss` 路径仍优先；BusyBox 仍有可用回退，但不对每个 PID fork。
- 本机进程列表（local）不受影响。
- Host Browser / 终端交互会话不另开第二路 SSH 登录；采集仍走现有 session handle 的 exec channel。

## 架构

- 前端：`hostStatsStore.fetchStats`、`taskManagerStore` 基本刷新加单飞；`App.tsx` / `ProcessManagerPanel` 轮询改为「完成后再约下次」（`setTimeout`），间隔随上次耗时与负载拉长；重连不补发积压。
- Rust：`host_stats/remote.rs` 换轻量脚本（一次 awk / 无 sleep / 无 `ls /proc/[0-9]*`）；`process/remote.rs` BusyBox 回退改为单条 `ps`（去掉 base64 与 per-PID cat）；采集 `exec` 带 1～2s 总超时，超时关 channel。

## 设计

- 每台会话：同时最多 1 条主机状态、1 条进程 basic、1 条 ports 在飞；上一条未回则跳过本次 tick。
- 超时约 2s：关 channel，远端收到挂断后退出。
- 刷新：基准约 2s；若上次 ≥1s 或负载偏高，拉到 5～15s。
- 状态栏 CPU：无 `sleep` 采样，用 loadavg/核数估算或等价轻量读法。

## 测试

- 会失败的断言：BusyBox 命令不含 `base64` / 不含 `for d in /proc`；主机脚本不含 `sleep 0.2` 与 `ls -d /proc/[0-9]*`；`fetchStats` 并发第二次被跳过。
- 完成前 `./scripts/run-all-tests.sh` 通过。真机 rockchip 板不在自动化里。
