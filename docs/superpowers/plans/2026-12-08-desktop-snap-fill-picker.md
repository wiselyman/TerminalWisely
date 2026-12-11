# Desktop Snap 填空选窗说清楚

## 要保住的旧行为

- 悬停最大化仍出五模板；点格贴当前窗；贴格固定分区/盖 Dock/接缝可拖。
- 单击最大化仍整面铺满。

## 架构

- [`DesktopSnapLayoutsMenu.tsx`](src/components/desktop/DesktopSnapLayoutsMenu.tsx)：填空改为「点空格选中 → 点带名称的应用列表」；填空阶段不因点外部关闭。
- i18n / CSS / E2E 同步。

## 设计

贴当前后弹出填空面板：大布局图高亮空格；下方列出可放的已开应用（图标+名称）。先点空格再点应用，或默认选中第一个空格直接点应用。Esc/「完成」结束。
