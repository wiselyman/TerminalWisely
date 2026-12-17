# 状态栏 CPU 用 /proc/stat 差分

**Goal:** 状态栏 CPU% 反映真实占用，不再用 loadavg÷核数封顶成 100%。

## 要保住的旧行为

- 状态栏仍显示 CPU / 内存 / 负载；负载数字仍来自 loadavg。
- 主机采集仍单飞、约 2s 超时；脚本仍无 `sleep`、无 `ls /proc/[0-9]*`。
- 仍走现有 SSH session 的 exec channel，不另开登录。

## 架构

- 远程脚本读一行 `/proc/stat`，上报 `cpu_idle_jiffies` / `cpu_total_jiffies`，不再用 load÷cores 写 `cpu_usage_percent`。
- `SessionManager::get_host_stats` 按 session 记住上次 jiffies，用差分填 `cpu_usage_percent`；首次样本可为 0。
- 纯函数 `cpu_usage_from_jiffies` 放 `host_stats`，单测覆盖。

## 设计

- 用户看到的 CPU% 应对齐 `top` 的 busy（约 `100 - idle%`），负载高但 idle 仍有余时不得显示 100%。
- 第一次刷新可能短暂显示 0%，第二次起有差分。

## 测试

- 会失败：脚本不得含 `100.0*l/c` / load÷cores；`cpu_usage_from_jiffies` 在 idle 升高时给出合理 busy%。
- `./scripts/run-all-tests.sh` 通过。
