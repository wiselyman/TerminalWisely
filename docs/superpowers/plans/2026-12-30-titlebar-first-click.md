# 标题栏按钮第一次点击就生效

> **For agentic workers:** 当轮缺陷。先写会失败的回归测试，看到失败，再改代码。计划没写的行为不加。不提交，除非用户要求。

**缺陷：** 顶部一排按钮经常要按两次才生效。范围是交通灯旁边的 Home、本机桌面，以及标题栏右侧的图标按钮。

**取证：**
- 本机是 macOS 27.3.1。窗口使用 `titleBarStyle: Overlay`，网页标题栏铺在系统标题栏区域下面。
- 交通灯旁边的按钮和右侧图标都在这条系统标题栏带子里。带子下面的内容区，一次点击就能打开终端。
- 用直接送进窗口的合成点击，Home、本机桌面、主题按钮一次就能生效。这条路径不经过 AppKit 对标题栏单击/双击的判定，所以 Playwright 和合成点击复现不了用户的手点。
- wry 0.55.1 的 `WryWebView` 没有自己实现 `_opaqueRectForWindowMoveWhenInTitlebar`。macOS 27 会把自定义标题栏区域当成系统所有，并在区分单击和双击之前推迟把点击交给控件。Chromium 和 Zed 用这个方法把整块内容视图标成应用自己的标题栏，点击就立即送达。
- 第一次安装之后，正在运行的窗口里 `WryWebView` 和 `TaoView` 仍使用 `NSView` 的同一份实现。内容视图返回的矩形是 `{{0, 0}, {0, 0}}`。`NSView` 已经实现了这个选择子，而 `instance_method` 会顺着父类查找，所以安装逻辑以为方法已经存在，没有加上覆盖。
- 当前窗口的标题栏父视图类名是 `NSKVONotifying_NSThemeFrame`。只认 `NSThemeFrame` 会继续往上走，并可能改到系统标题栏类。
- 不能把窗口设成 `isMovable = false`。Tauri 的 `startDragging` 走 `performWindowDragWithEvent`，窗口不可移动时拖动会失效。
- 交通灯位置仍由现有的 `inset_macos_traffic_lights` 负责。标题栏容器要继续包住三个按钮，否则交通灯看得到却点不到。

## 要保住的旧行为

- 点 Home 回到主机目录，点本机桌面图标进入本机桌面。各一次点击完成。
- 标题栏右侧的对话、桌面、主题、语言，各一次点击就打开或切换。主题菜单和语言菜单仍从按钮下方弹出。
- 标题栏空白拖动区仍能拖动窗口。双击这块空白仍切换最大化。
- 交通灯的关闭、最小化、缩放仍可点。
- `acceptFirstMouse` 保持开启。窗口未激活时的第一次点击仍送给网页。
- 终端输入、页签切换、桌面图标打开方式不变。
- Windows 和 Linux 的标题栏按钮行为不变。

## 架构

| 职责 | 文件 |
|---|---|
| 标题栏点击归属 | 新建 `src-tauri/src/macos_titlebar.rs`。纯函数决定：全尺寸内容窗口返回视图 bounds，否则返回空矩形。macOS 上把 `_opaqueRectForWindowMoveWhenInTitlebar` 加到当前 WKWebView 及其内容父视图的类上。父类已经实现该方法时仍要覆盖。类名带 `NSKVONotifying_` 前缀的系统标题栏类视为系统类，停在那里。返回值按该窗口是否带 `FullSizeContentView` 计算。 |
| 启动时安装 | `src-tauri/src/lib.rs` 在主窗口创建后调用安装。不改交通灯位置算法，不改 `isMovable`。 |
| 回归 | `macos_titlebar.rs` 里的单元测试覆盖两种矩形。`scripts/smoke-product-checklist.mjs` 断言启动路径安装了这个方法。 |

依赖方向：`lib.rs` 调用 `macos_titlebar`。前端标题栏结构和 CSS 不改。`App.tsx` 已经过大，这次不拆。

## 设计

用户在 macOS 上点标题栏里的 Home、本机桌面，或右侧任意图标。第一次按下就切换页面或打开菜单，不用再按一次，也不用等双击间隔。点在按钮上时窗口不跟着拖走。按住标题栏中间空白处拖动，窗口跟着移动。没有新的提示文案，按钮外观不变。

## Tasks

### Task 1: 标题栏点击立即交给网页

**Files:**
- Create: `src-tauri/src/macos_titlebar.rs`
- Modify: `src-tauri/src/lib.rs`
- Modify: `scripts/smoke-product-checklist.mjs`
- Test: `src-tauri/src/macos_titlebar.rs` 的 `#[cfg(test)]`

**Interfaces:**
- Produces: `opaque_titlebar_rect(full_size_content: bool, bounds: TitlebarRect) -> TitlebarRect`
- Produces: `install_titlebar_click_delivery(window: &tauri::WebviewWindow)`，仅 macOS 有实际动作

- [x] 写会失败的测试：全尺寸内容窗口返回传入的 bounds；非全尺寸内容窗口返回宽高为 0 的矩形。
- [x] 运行 `cargo test --manifest-path src-tauri/Cargo.toml macos_titlebar`，看到失败。
- [x] 实现矩形函数，并在 macOS 上给 WKWebView 安装该方法。启动时对主窗口调用一次。
- [x] 再跑这一层测试，看到通过。
- [x] 冒烟检查断言 `lib.rs` 调用了安装函数，且源码包含 `_opaqueRectForWindowMoveWhenInTitlebar`。
- [x] `node scripts/check-no-agent-hardcoding.mjs` 通过。

### Task 1b: 父类已有该方法时仍覆盖

**Files:**
- Modify: `src-tauri/src/macos_titlebar.rs`
- Test: `src-tauri/src/macos_titlebar.rs` 的 `#[cfg(test)]`

- [x] 写会失败的测试：`NSView` 的子类在安装之后，该方法的实现地址不再等于 `NSView` 的实现地址。`NSKVONotifying_NSThemeFrame` 被认成系统标题栏类。
- [x] 运行 `cargo test --manifest-path src-tauri/Cargo.toml macos_titlebar`，看到失败。
- [x] 只在当前类自己已经定义该方法时跳过。系统标题栏类的判断去掉 `NSKVONotifying_` 前缀。走到这类父视图时停止。
- [x] 再跑这一层测试，看到通过。
- [x] 重建后的窗口里，`WryWebView` 返回的矩形等于它的 bounds，实现地址不同于 `NSView`。

### Task 2: 收口

- [x] 运行 `./scripts/run-all-tests.sh`，看到本次通过输出。
- [ ] 在真实窗口里各点一次：Home、本机桌面、主题、语言。空白标题栏仍能拖动。交通灯仍能关闭或最小化。合成点击不能代替这一步。窗口若不在当前桌面，写明这项未测。
