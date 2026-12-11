# Local Desktop 页签仅保留系统图标

## 要保住的旧行为

- Local Desktop 仍是 SSH 前首个固定页签、不可关闭；点击仍打开本机 Desktop。
- 页签仍显示本机 OS 图标（`ServerOsIcon` + `localOsId()`）。
- 名称通过 `title` / `aria-label` 可访问，不依赖可见文字。

## 架构

- `App.tsx`：去掉 Local 页签上的 `.tab-title` 可见文字；页签加 `aria-label`/`title`。
- `App.css`：可选 `.tab.is-icon-only` 收紧内边距，与 Home 图标按钮密度接近。
- 契约：`App.homeTab.test.ts` 断言无可见 `tab-title` 文案节点。

## 设计

页签条：Home 图标 | [本机 OS 图标] | SSH 主机…。悬停仍显示 “Local Desktop”。
