# Workbench Markdown 空白正文（统计有字）

## 要保住的旧行为

- 打开 `.md` 后统计角标仍显示字数；正文可编辑、可滚动。
- Workbench 树、文档页签、嵌入 MarkWisely（无第二侧栏）不变。
- 浮窗透明壳 + 标题 Dock glass 材质契约不变。

## 架构

| 落点 | 改动 |
|------|------|
| `MarkWiselyWindow.css` | `.markwisely-window-body` 自身成为 flex 填充链；编辑器宿主绝对铺满，避免 `height:100%` 在嵌套 flex 下塌成 0 |
| `FileWiselyWindow.css` | `.filewisely-window` 对齐 `.editorwisely-window` 的 height/flex/color |
| `markWiselyLayoutContract.test.ts` | 契约锁 flex 链与绝对铺满 |
| E2E | 统计有字 ⇒ `.vditor-ir` 高度足够且含正文 |

## 设计

1. 用户在 Workbench 点开 `.md`：正文立即可见，不只角标有字数。
2. 最大化/拖树宽后正文仍铺满内容区。

## 编码任务

### Task 1: 失败契约 + E2E

- [x] 契约：`.markwisely-window-body` 含 `display:flex` + `min-height:0`；`.markwisely-editor` 为 `position:relative`；宿主/`vditor` 绝对 `inset:0`。
- [x] E2E：Workbench 打开 seeded md，统计匹配 `\d+ words` 且 `.vditor-ir` height > 120 且含种子文案。
- [x] 见红。

### Task 2: 接线

- [x] CSS 修高度链；`.filewisely-window` 补布局。
- [x] 契约/E2E 绿。

### Task 3: 收口

- [x] `./scripts/run-all-tests.sh` 全绿。
