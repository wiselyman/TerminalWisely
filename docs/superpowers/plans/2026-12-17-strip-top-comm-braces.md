# 去掉 top 进程名外的大括号

**Goal:** 进程管理器名称列不显示 `{ffs.adb-daemon}` 这类花括号，只显示 `ffs.adb-daemon`。

## 要保住的旧行为

- BusyBox `top` 路径仍提供 CPU/内存；GNU `ps` 路径不变。
- 内核线程 `[...]` 仍过滤；命令列仍保留完整 COMMAND（可含 `{comm} /bin/bash ...`）。
- 名称仍优先用线程/进程自己设的 comm，而不是一律改成 `bash`。

## 架构

- `process/remote.rs`：`display_process_name` 去掉首尾 `{}`，再取路径最后一段；`parse_busybox_top` / `parse_busybox_process_list` / `parse_ps_basic` 共用。

## 设计

- 名称列：`{usb-service}` → `usb-service`；`/usr/bin/adbd` → `adbd`。
- 无新界面。

## 测试

- 会失败：`{ffs.adb-daemon}` / `{usb-service}` 解析后名称不含 `{}`。
- `./scripts/run-all-tests.sh` 通过。
