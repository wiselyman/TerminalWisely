# 端口转发意图卡（短向导）

**Goal:** 点 `+` 先出三张带图的意图卡，选完再进表；表内用短标签，去掉啰嗦下拉。

## 要保住的旧行为

- 本机桌面没有 Port Forward；SSH Dock 顺序不变。
- 底层 `kind` 与地址、冲突、关窗不停、断开会话释放不变。
- 无 Continue / Skip / Start all；不另开登录；Browser 临时代理独立。
- 复制按钮 28px，`flex: 0 0 auto`；只用 `--tw-*`。

## 架构

- 主要改 `PortForwardWindow.tsx` / `.css`、i18n、`modalChrome.test.ts`、`e2e/host-desktop.spec.ts`。
- 意图图用窗口内联 SVG（或同文件小组件），不引新依赖。
- invoke 仍传 `local|remote|dynamic`。

## 设计

1. 点 `+` → 显示意图选择层（三张卡），不立刻加行。
2. 每张卡：带「本机 / 服务器」标注的方向图 + 短标题（接来 / 回连 / 代理）。禁止无标签的空方块箭头。
3. 点卡 → 追加该 `kind` 的行，关闭选择层；表内「做什么」列是短标签按钮（监听中不可改；未监听可再点开换意图）。
4. 结果卡保留地址 + 更短 hint；空状态一句「点 + 选择怎么连」。
5. 禁止 Skip wizard、整行蓝按钮、Modal 向导页。

## 测试

- modalChrome：有 `port-forward-intent-picker` / `port-forward-intent-local`，无长 `select` option 文案依赖；无 Skip wizard。
- Playwright：`+` → 见卡 → 点 local → 填端口启动 → 见 `127.0.0.1:3306`。
- `./scripts/run-all-tests.sh` 通过。
