# Windows 本机终端不再用 -File 加载未签名别名脚本

## 要保住的旧行为

- 本机终端在 Windows 上仍启动 `powershell.exe`，没有 Coreutils 资源时参数仍只有 `-NoLogo`。
- 有 Coreutils 资源时，仍只给这个子进程前置 `windows-coreutils\bin`，不改父进程 PATH、不写 Profile、不改系统 PATH、不改注册表里的执行策略。
- 启动后仍清掉与 bundled `*.exe` 同名的会话别名，让 `ls` 落到 Coreutils，而不是 `Get-ChildItem`。
- 交互会话的执行策略保持用户原设置。`Get-ExecutionPolicy` 不会变成 `Bypass`。
- Unix 本机 PTY 的输入、缩放和输出不变。

## 架构

- [`src-tauri/src/local_terminal.rs`](src-tauri/src/local_terminal.rs)：启动参数收成 `windows_powershell_args`。别名脚本正文用 `-EncodedCommand` 交给进程，不再 `-File`。
- 脚本文件仍由 [`scripts/fetch-windows-coreutils.ps1`](scripts/fetch-windows-coreutils.ps1) 生成，内容不变。终端只把它当数据读入。
- 不拆文件。Smoke 断言启动参数不再包含 `-File`。

## 设计

打开本机 Desktop 的 Terminal。PowerShell 提示符直接出现，不再刷红色「未对文件 coreutils-aliases.ps1 进行数字签名」。用户自己的执行策略不动。`ls` 仍走这次会话 PATH 里的 Coreutils。

## 任务

- [x] 先写会失败的测试：无脚本时只有 `-NoLogo`；有脚本（含 UTF-8 BOM）时是 `-NoLogo -NoExit -EncodedCommand`，解码后与正文一致，且参数里没有 `-File`、`-ExecutionPolicy`。
- [x] 看到 `cargo test --lib local_terminal::tests` 因缺少 `windows_powershell_args` 失败。
- [x] 实现编码与 `start` 接线。读不到脚本时只保留 PATH 和 `-NoLogo`，不回退到 `-File`。
- [x] 同一组测试通过。更新 smoke 与 `docs/TEST_MATRIX.md` 的对应句。
