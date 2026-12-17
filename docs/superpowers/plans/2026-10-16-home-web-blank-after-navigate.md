# Home 网页地址有 URL 但内容空白

## 要保住的旧行为

- Home 左栏网页 / 命令 / 文件 + 钉住 + 可拖分割条仍可用。
- `home_browser_navigate` 成功时左栏 URL 与原生 WebView 同页。
- 主机 SOCKS Browser 的 hide/show / minimize / restore 语义不变。
- 无 URL 时仍显示 `home-work-web-empty`。

## 架构

| 文件 | 职责 |
|------|------|
| `src/stores/browserStore.ts` | `setNativeVisible(true)` 真正 show；`navigate` 对内容槽 bounds 短重试；失败写入 `error` |
| `src/lib/aiEngineer/toolBridge.ts` | navigate 后若 store.error 则 `ok:false`，不假成功 |
| `src/components/home/HomeWorkspace.tsx` | 槽位就绪后 ensure+bounds+show；webUrl 与 native 不一致时补 navigate |
| 测试 | vitest：`setNativeVisible(true)` 调 show；navigate 无 bounds 重试；toolBridge 失败不假成功 |

## 设计

- 用户/Agent 打开百度后：左栏地址栏与内容区同页，非白底空槽。
- 槽位未量到时：工具结果 `ok:false` + error；地址栏可保留 URL，但不宣称成功。
- 502 模型网关错误不在本缺陷范围（另查 provider）。

## 任务

### Task 1: setNativeVisible(true) 真正 show + navigate bounds 重试

- [x] 失败测试：`setNativeVisible(true)` 调用 `browser_set_visible` visible=true。
- [x] 失败测试：无内容槽时 navigate 设 error 且不调 `browser_navigate`。
- [x] 实现；toolBridge 读 error 返回 ok:false；HomeWebSurface 在 webUrl 变化时补 navigate。

### Task 2: 回归

- [x] 相关 vitest 通过（`browserStore.homeNativeVisible` + home browser toolBridge / sync / hostTools）。
- [ ] 全量 `./scripts/run-all-tests.sh`（发版前跑）。

## 分隔条拖动白块遮聊天（同文件续）

原生子 WebView 在 HTML 之上。拖动时若用旧的更宽 rect 收尾，白底会盖住右侧聊天。

- 拖动开始先隐藏原生面；松手后按内容槽最新 rect 再显示。
- `syncBounds` 在隐藏期间只记住最新 rect，不立刻 `show`。
- 尺寸变化不再每次 `await ensureForSession` 后再改 bounds。
