# EditorWisely 0.1.2

## 要保住的旧行为

- 从 Home 打开 MarkWisely 时仍进入 Markdown 编辑器，原有多文档、恢复草稿与保存行为保持不变。
- 从 SSH Hosts 打开远程 Markdown 时仍由 MarkWisely 处理，数据继续隔离在当前 SSH 会话。
- Home 文件树仍操作本机文件；Hosts 文件树仍使用当前 SSH 会话，不因打开编辑器创建新连接。
- 关闭 MarkWisely 文档仍遵循现有未保存保护和恢复机制。

## 架构

- `src/components/desktop/EditorWiselyWindow.tsx` 与 `src/stores/editorWiselyStore.ts` 承载新工作区和按本机/SSH 会话隔离的文档状态；不复用 MarkWisely 的文档状态模型。
- `src/components/desktop/DesktopDock.tsx`、`DesktopPanel.tsx`、`DesktopIcons.tsx` 注册独立 EditorWisely 入口；Home 与 SSH 文件管理器在各自文本文件打开动作中调用独立 open API。
- `src/lib/editorWiselyFiles.ts` 统一文件读写适配：本机复用 `localFsApi`，远程复用当前会话的 `preview_read_bytes` / `preview_write_bytes`。文本解码/编码与语言识别保持为独立纯逻辑。
- 编辑器采用 CodeMirror 6，依赖和语言包由 `EditorWiselyWindow` 装配；共用桌面窗口壳，不把编辑器细节塞入 MarkWisely 组件。
- 版本元数据更新 `package.json`、`src-tauri/Cargo.toml`、`src-tauri/tauri.conf.json` 和 README；产品名仍为 TerminalWisely。中英文案、静态检查和 `docs/TEST_MATRIX.md` 同步增加入口与能力。

## 设计

- 用户从 Home 或 Hosts 文件管理器的文本文件菜单选择“用 EditorWisely 打开”；成功后打开/聚焦 EditorWisely 窗口并载入目标文件。Dock 同时提供 EditorWisely 和 MarkWisely 两个入口。
- 编辑器顶部显示文档标签和保存状态；中央为带行号、语法高亮的编辑区；底部状态栏显示语言、行列、编码和换行符。工具栏提供查找/替换、撤销/重做与保存。
- 文件加载时显示文档区域加载状态；成功后显示内容。二进制、不支持的编码或超过限制的文件在编辑器内显示可读错误，且不覆盖原文件。读取/保存失败在文档区域提示；编辑内容保留，可重试保存。
- 未保存标签关闭时出现保存/放弃/取消确认；切换标签不丢编辑内容。SSH 断开时保留内存和恢复草稿，连接恢复后用户可重试保存。
- 保存保持原始 UTF-8/UTF-8 BOM 标记和 LF/CRLF；其他编码明确拒绝编辑并说明原因，避免静默转换。

## 任务

- [ ] 为文本检测、BOM/换行往返、大小/二进制拒绝和语言模式映射添加 Vitest 测试，先确认失败，再实现纯逻辑。
- [ ] 为本机与 SSH 文件适配添加测试，覆盖当前会话路由、读取/写入成功、断线和失败保留内容；复用既有 Rust 文件命令，不新增第二 SSH 路径。
- [ ] 为 EditorWisely 文档 store 添加测试：会话隔离、多文档打开/切换、修改状态、保存成功/失败、关闭确认和恢复草稿。
- [ ] 引入 CodeMirror 6 及所需语言包，构建 EditorWisely 窗口、标签、状态栏、查找替换、撤销/重做、缩进和保存交互；先添加可失败的组件/交互测试。
- [ ] 将 EditorWisely 注册为 Dock 应用，并接通 Home 本机和 Hosts 远程文件管理器的“用 EditorWisely 打开”；Playwright 覆盖本地/远程打开保存、标签切换、关闭保护/失败提示，并回归 MarkWisely 路径。
- [ ] 更新中英文文案、静态产品检查、版本号和 `docs/TEST_MATRIX.md`；执行硬编码禁检与完整 `./scripts/run-all-tests.sh`，并记录所有通过结果。

## 2026-11-12 缺陷补充：只读文本文件保存失败

### 要保住的旧行为

- 对有写权限的文件点击保存后，仍写回原路径并保留 BOM 与换行格式。
- SSH 文件仍通过当前会话写回远端，不切换为本机另存。
- 保存失败时原文档仍保持未保存状态，编辑内容不丢失。

### 架构

- `EditorWiselyWindow.tsx` 负责只读错误解释和“另存为”动作；复用 Tauri 原生保存面板获得用户选择的可写目标。
- `editorWiselyStore.ts` 增加本机另存方法，只在写入新路径成功后更新文档路径与 savedText；不改变现有目标文件权限。
- Vitest 锁定另存成功后路径/dirty 状态转移；Playwright 覆盖另存交互及原文件未被覆盖。

### 设计

- 本机目标写入因权限拒绝失败时，原错误继续显示，并提供“另存为”。用户选择新路径后写入成功，当前标签改为新路径；取消选择时文档内容与未保存状态保持不变。
- SSH 保存路径和权限失败提示保持当前行为，不显示本机另存选项。

### 任务

- [ ] Store 测试先验证 save-as API 不存在/路径没有转换，再实现写入成功后的目标路径切换和取消/失败保留。
- [ ] 增加只读失败后的 Save As 本机 UI，使用原生保存对话框和既有字节写入接口；不自动修改源文件权限。
- [ ] 加入可自动化的 Save As E2E、双语文案和 smoke wiring，运行硬编码禁检及全量测试。

## 2026-11-12 缺陷补充：编辑后自动保存未触发

### 要保住的旧行为

- 点击工具栏保存仍立即写回当前路径；保存失败时保持文本、dirty 状态和错误提示。
- 编辑器标签、Home/SSH 会话隔离及 MarkWisely 的保存路径不受影响。
- 关闭未保存文档仍显示保存/放弃/取消保护；自动保存成功后不再误报未保存。

### 架构

- `EditorWiselyWindow.tsx` 按当前活动文档的 `text`、`savedText`、`saving` 与 `error` 安排 800ms 空闲保存；用户继续输入会重置计时。
- 自动保存继续调用 `editorWiselyStore.save(target, doc.id)`，不另建本机或 SSH 写入通道。
- 保存失败后停止对同一文本的自动重试；后续编辑清除错误并重新安排保存，用户也可手动重试。
- `e2e/home-local-terminal-chat.spec.ts` 验证编辑后空闲触发本机写入、连续编辑只保存最终内容，并继续覆盖手动保存和错误路径。

### 设计

- 用户停止输入 800ms 后自动保存当前文档；保存期间状态栏显示“正在保存”，成功后显示“已保存”。
- 输入未满 800ms 就切换标签或关闭时，dirty 文档仍走现有关闭保护；后台不会保存非活动标签。
- 自动保存失败时保留编辑内容并显示当前错误，不循环重试；修改内容或点击保存后再重试。

### 任务

- [x] 先增加 Playwright 回归：编辑本机文档后等待自动保存并断言 IPC 写入；模拟连续输入并断言最终写入文本；失败后保留 dirty 与错误提示。
- [x] 运行新增用例确认它因缺少自动保存触发而失败，再在 `EditorWiselyWindow.tsx` 实现 800ms 空闲自动保存及失败后的重试抑制。
- [x] 跑 EditorWisely 相关 Vitest/E2E、硬编码禁检及 `./scripts/run-all-tests.sh`。


## 2026-11-12 缺陷补充：重新打开后编辑区未显示磁盘内容

### 要保住的旧行为

- 打开 Home 本机文件和当前 SSH 会话文件后，编辑区显示与读取字节解码所得完全一致的内容。
- 打开中发生的文档读取不会覆盖用户已输入的未保存文本。
- 编辑器输入、自动保存、手动保存、语言模式、标签隔离和 MarkWisely 文件打开行为保持正常。

### 架构

- `editorWiselyStore.ts` 给 `EditorDocument` 增加 `loading` 状态；创建文档时设为 true，字节加载成功或失败时设为 false。
- `EditorWiselyWindow.tsx` 在加载完成前不创建 CodeMirror；加载完成后根据文档状态创建编辑器，避免空文档实例覆盖异步载入的文件内容。
- Store 的异步读取完成时仅在文档仍处于 loading 且内容未被编辑时写入读取结果，防止慢速读取覆盖用户输入。
- `editorWiselyStore.test.ts` 覆盖 loading 生命周期、文件文本载入和读取慢时用户输入保护；Playwright 覆盖打开已有本机文件后首屏呈现内容。

### 设计

- 打开文件后，编辑区在读取期间显示加载状态；成功后显示磁盘文本，失败仍显示错误且不显示错误的空白“已保存”文档。
- 本机和 SSH 文件共用相同加载状态与 CodeMirror 创建时序。

### 任务

- [x] 先添加 Store 延迟读取/迟到覆盖保护用例和 Playwright 关闭再打开后的文件内容呈现用例，确认旧时序导致编辑区为空且迟到读取会覆盖用户编辑。
- [x] 实现文档 loading 生命周期与 CodeMirror 加载完成后创建；确保迟到的读取结果不覆盖期间用户输入。
- [x] 运行 EditorWisely 单元/E2E、硬编码检查和 `./scripts/run-all-tests.sh`。


## 2026-11-16 缺陷补充：语法高亮覆盖与最近目录

### 要保住的旧行为

- 已有 JS/TS、Go、Python、JSON、Markdown、HTML、CSS/Sass、YAML、XML、Rust、SQL、C++、Java、PHP 高亮不退化。
- `.txt`、`.log` 等普通文本继续以纯文本呈现；Home 与每个 SSH 会话的文档和最近路径保持隔离。
- 从 Home/Hosts 文件管理器或 EditorWisely 选择器打开文件，关闭文档后再次打开选择器仍定位到该文件所在目录。
- 800ms 空闲保存、读取状态、失败保留内容和 MarkWisely 行为保持不变。

### 架构

- `src/lib/editorWiselyText.ts` 继续负责扩展名到语言标识的映射；新增 `src/lib/editorWiselyLanguages.ts` 集中装配语言扩展，为现有可识别语言逐项提供 CodeMirror 支持。
- 对缺失的 C、Shell、TOML、Kotlin、Swift、Ruby、properties、Dockerfile、Makefile 使用 `@codemirror/legacy-modes` 的 `StreamLanguage`；CodeMirror 原生语言包继续沿用现有依赖。
- 新增 `src/lib/editorWiselyRecents.ts` 按 `desktopTargetKey` 读写最近文件并计算父目录；`editorWiselyStore.open` 在任何入口统一记录路径，`EditorWiselyWindow` 打开选择器时传入最近路径的父目录。
- `MarkWiselyFilePicker` 已支持 `initialPath`，保持共享组件与本机/远程列目录接口不变。

### 设计

- 文件语言标识有对应解析器时启用语法高亮；纯文本或未知扩展名保持无语法高亮。
- 打开文件、关闭文档，再点“打开文本文件”时，Home 显示最近本机文件所在目录；SSH Hosts 显示当前 SSH 会话最近远程文件所在目录。没有最近文件时继续使用现有 Home/SSH 根目录默认值。

### 任务

- [x] 为缺失语言的扩展映射与实际解析器、纯文本回退添加 Vitest 测试；先观察 C++ 变体扩展缺失映射测试失败，再补充常用 JavaScript/TypeScript、C++、Sass 与 Shell 扩展名，并以实际高亮 token 验证注册解析器。
- [x] 为按本机/SSH 会话隔离的最近文件读写、父目录解析及无最近文件回退添加 Vitest 测试；让 store.open 统一记录路径并将最近文件父目录传给选择器。
- [x] Playwright 覆盖打开已有文件、关闭文档、再次打开选择器并断言目录，以及 shell/Go/JS 高亮解析行为。
- [x] 更新 `docs/TEST_MATRIX.md`；运行硬编码检查及完整 `./scripts/run-all-tests.sh`。


## 2026-11-17 缺陷补充：文件列表排序与 EditorWisely 图标裁切

### 要保住的旧行为

- 文件列表默认仍按文件管理器返回的顺序显示；目录导航、选择、多选、拖动和双击打开行为不变。
- 搜索结果视图和网格视图维持现有布局；排序只影响列表视图展示，不改文件系统及搜索数据。
- Home 与 Hosts 桌面中的 Dock 图标保持原顺序和样式；桌面图标不会被窗口底边或 Dock 遮住。

### 架构

- `src/lib/localFsSort.ts` 负责纯排序及缺失元数据排序规则；`LocalFsContentsView.tsx` 只管理当前排序字段/方向并渲染可访问的表头按钮。
- Name、Size、Modified 可排序；目录保持在文件之前，缺失 Size/Modified 值排在已知值之后，重复键保持输入顺序。
- `src/styles/desktop.css` 调整桌面图标列的可用高度与换列/滚动行为，避免低窗口高度时最后图标被 Dock 覆盖；Dock 本身及应用顺序不改。
- 新增纯逻辑单测和 Playwright UI 回归，不改 Rust 文件接口或 `DesktopIcons` 应用注册。

### 设计

- 点击 Name、Size 或 Modified 表头按升序排列；再次点击同一表头切换降序；当前列显示方向指示并通过 `aria-sort` 暴露状态。
- 小窗口下桌面应用图标在图标区内换列或滚动，EditorWisely 图标及文字均能完整查看和点击。
- 排序只在当前列表组件生命周期内生效；重新打开或切换目录恢复文件管理器默认顺序。

### 任务

- [x] 为 Name/Size/Modified 升降序、目录优先、缺失值末尾及稳定排序添加纯函数单测，先看到失败再实现排序工具。
- [x] 将列表表头改为可排序按钮，添加键盘/ARIA 状态与排序指示；Playwright 覆盖列排序和目录导航/选择不回归。
- [x] 增加窄高度桌面图标布局回归，调整 CSS 使 EditorWisely 完整可见且可点击。
- [x] 更新 `docs/TEST_MATRIX.md` 和深浅主题截图基线，运行硬编码检查与完整测试套件。


## 2026-11-17 桌面图标补充：EditorWisely 独立换到下一列

### 要保住的旧行为

- 每个目标的应用入口均保留，尤其 EditorWisely 不因窗口高度不足而隐藏或裁掉。
- Dock 顺序、桌面点击行为及现有短窗口不遮挡保证不退化。

### 架构

- `DesktopIcons.tsx` 保持根据目标完整渲染应用清单；桌面图标容器的列布局仅由 `desktop.css` 控制。
- 短窗口下图标列区域需为跨列预留明确宽度，避免 max-content 宽度导致换列仅在裁切区域发生。
- Playwright 断言 EditorWisely 与 MarkWisely 的图标横坐标分属不同列，并验证 EditorWisely 完整位于 Dock 上方。

### 设计

- 桌面图标自上而下排列；当前列空间不足时从列顶开始进入右侧新列。
- EditorWisely 始终显示在清晰可见的第二列中，不因顺序靠后而隐藏。

### 任务

- [x] 先扩展短窗口 E2E，断言 EditorWisely 与 MarkWisely 分属不同列，并验证图标完整位于 Dock 上方。
- [x] 明确桌面图标区的换列宽度与高度约束，预留可见第二列使 EditorWisely 落在新列并保持完整可见。
- [x] 更新测试矩阵，运行定向 E2E、硬编码检查与完整测试套件。
