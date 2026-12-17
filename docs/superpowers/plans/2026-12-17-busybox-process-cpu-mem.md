# BusyBox 进程列表带真实 CPU / 内存

**Goal:** 低配板（BusyBox `ps` 没有 `-o pcpu`、`ps w` 没有 VSZ）上，进程管理器不再整列显示 `0.0%` / `0 B`。

## 要保住的旧行为

- GNU `ps` 路径不变：`ps --no-headers -eo pid=,ppid=,pcpu=,rss=,comm=` 有输出就按原样解析。
- BusyBox 回退仍是单次 exec，不 base64、不遍历 `/proc`、不对每个 PID fork。
- 采集仍走 `exec_collect` 的 2s 总超时；内核线程（`[...]`、`kworker`）仍被过滤。
- 端口列表仍走 `ports` 模式，不受影响。

## 架构

- `process/remote.rs`：`busybox_list_command` 改为一次 `top -b -n 1`（真实 `%CPU`、`VSZ`）加一次 `ps -o pid,rss`（RSS），中间用 `--TW-RSS--` 分隔。
- 新增 `parse_busybox_top`：按表头 `PID` / `VSZ` / `%CPU` / `COMMAND` 找列，有 RSS 就优先用 RSS 作内存，否则用 VSZ。
- 顶部 `top` 解析为空时，才退回原来的 `ps w` 解析。
- 真机探测（BusyBox 1.37）：`top -b -n 1` 约 0.15s，输出含 `%CPU`；`ps -o` 支持 `pid,ppid,vsz,rss,stat,comm,args`，不支持 `pcpu`。

## 设计

- 进程管理器：CPU 与内存列显示 `top` 同口径的数值，按 CPU 降序；没有 `top` 的系统仍显示名称（数值可能为 0）。
- 无新文案、无新界面。

## 测试

- 会失败：Rust——用真机 `top` 输出样例，`purevision` 的 CPU ≈ 43.2；命令含 `top -b -n 1` 与 `ps -o pid,rss`；RSS 合并后内存不是 0。
- `./scripts/run-all-tests.sh` 通过。
