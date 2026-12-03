# Files OS 拖放自动上传

## 要保住的旧行为

- 拖本地文件到 Terminal：不上传、不出现 drop overlay（`e2e/ssh-drag-upload.spec.ts`）。
- SSH Files 右键/工具栏「上传」仍走对话框 + `uploadLocalPathsToSession` + `upload_files`。
- 页签上拖放本地文件仍可上传（`App.tsx` tab `onDrop`）。
- Files 内部 pointer 拖移（移动条目）不改；不恢复 HTML5 内部 DnD。

## 架构

- 新增纯函数 `src/lib/osFileDropTarget.ts`：按坐标 `elementFromPoint` 判定是否落在可见 Files 内容区（`[data-testid="local-fs-contents"]` / split），并排除 Terminal；返回 `{ surface: "ssh" | "local", sessionId? }` 或 null；macOS 下 `wry` 直接报 AppKit logical points（CSS px），Windows/Linux 按 `scaleFactor` 换算。
- 新增 `src/lib/osFileDropListener.ts`：
  - **关键约束**：`src-tauri/Cargo.toml` 启用了 `tauri` 的 `"unstable"` feature（多 webview），导致 `tauri-runtime-wry` 把主 webview 创建为 `WebviewKind::WindowChild`，拖放事件走 `WebviewEvent::DragDrop` → `emit_to_webview`，只投递给 `EventTarget::Webview` / `EventTarget::WebviewWindow`，**不会**投递给 `EventTarget::Window`。
  - 因此必须通过 `@tauri-apps/api/webview` 的 `getCurrentWebview().onDragDropEvent(...)` 订阅，而不是 `getCurrentWindow().onDragDropEvent(...)`。
  - 启动时预取一次 `scaleFactor`（并监听 `onScaleChanged` 刷新，失败回退 `window.devicePixelRatio || 1`），让 `enter`/`over`/`leave` 与 `drop` 的命中判定同步执行，避免 `over` 异步晚于 `drop`/`leave` 把 hover overlay 再次打开。
- 挂载点：`FileManagerPanel` 通过 `useOsFileDropUpload` 挂载监听，并在 `.catch` 中安全兜底；overlay 挂在 Files 内容区（复用 `--tw-*` 虚线强调，testid `files-os-drop-overlay`）。
- E2E：新增 `src/e2e/tauriWebviewMock.ts` 并在 `vite.config.ts` 中 alias `@tauri-apps/api/webview`；`e2eBootstrap.simulateOsFileDrop` 仅通过 webview mock 派发 enter/over/drop，与真机 `emit_to_webview` 语义一致；Playwright 断言 `upload_files` 收到当前目录。

## 设计

- 从 Finder/资源管理器拖到已打开的 SSH Files 内容区（含 Empty folder）：出现投放提示，松手后上传到当前 `contentsPath`/`getUploadDirectory()`，toast 用现有 `localFs.uploadOk`，列表刷新。
- 拖到 Terminal 或非 Files 区域：无 overlay、无上传。
- 本机 Files：松手复制进当前目录（与粘贴 copy 语义一致）；本轮以 SSH 上传回归为主，本机复制同链路一并接上。

## Tasks

### Task 1: 命中判定 + 失败测试

- [x] Vitest：`resolveOsFileDropTarget` 在 Files contents 命中、在 Terminal 上返回 null。
- [x] Playwright：打开 SSH Files 后 `simulateOsFileDrop`，期望 `getLastUpload()` 非空且 `remote_dir` 为当前目录；先失败。

### Task 2: 监听 + 上传

- [x] 实现 listener + overlay；SSH drop 调用既有 upload；Terminal 仍无 overlay。
- [x] 跑 Task1 测试与 `ssh-drag-upload` 变绿。

### Task 3: 全量

- [x] 更新 `docs/TEST_MATRIX.md` 拖拽上传行指向 Files OS drop。
- [x] `./scripts/run-all-tests.sh` 全绿。

### Task 4: 修复 `unstable` 多 webview 下 `onDragDropEvent` 目标错配并覆盖安装 `/Applications/TerminalWisely.app`

- [x] 新增 `src/lib/osFileDropListener.test.ts`（先看失败）：断言 `startOsFileDropListener` 注册在 `getCurrentWebview().onDragDropEvent` 上而非 `getCurrentWindow().onDragDropEvent`，且同步处理 `enter`/`over`/`drop`/`leave` 不产生 hover 竞态。
- [x] 修改 `src/lib/osFileDropListener.ts` 改用 `getCurrentWebview().onDragDropEvent`，预取并缓存 `scaleFactor`；`useOsFileDropUpload.ts` 补 `.catch`；新增 `src/e2e/tauriWebviewMock.ts` 并在 `vite.config.ts`、`src/e2eBootstrap.ts` 切换 mock 派发通道。
- [x] 跑定向 Vitest + Playwright `files-os-drop-upload` / `ssh-drag-upload`，再跑全量 `./scripts/run-all-tests.sh` 全部通过。
- [x] 构建 macOS release `.app` 并覆盖安装到 `/Applications/TerminalWisely.app`，核对产物版本与时间戳。
