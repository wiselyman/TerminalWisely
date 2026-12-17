# Modal 打开时隐藏 Home 原生网页

## 要保住的旧行为

- Modal 关闭后，若左栏仍是网页且有 URL，原生 WebView 重新显示在内容槽内。
- 未打开 Modal 时，Home 网页停靠与拖分隔条行为不变。
- 主机 Browser 浮窗行为不变。

## 架构

| 文件 | 职责 |
|------|------|
| `src/components/Modal.tsx` | 挂载时 `setNativeVisible(false)`，卸载时若 Home 网页面仍活跃则 `true` |
| 测试 | vitest：Modal mount/unmount 调 show/hide |

## 设计

- 任意 `Modal`（含操作工程）打开时，原生子 WebView 不盖对话框。
- 遮罩与对话框仍是现有 `modal-backdrop` / `modal`，不改壳。
