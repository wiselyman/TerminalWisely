# Home 视图去掉页签

## 要保住的旧行为

- 点主机、K8s、数据库图标，加号仍分别是 SSH、集群、数据库连接。
- 点 Home 图标进入本机工作区，侧栏列出操作工程。
- 侧栏页脚仍显示版本号；没有待更新时不出现更新按钮。
- 从数据库工作区切到主机或 K8s，数据库工作台仍关闭。

## 架构

- 本机入口只留侧栏 Home 图标。`App.tsx` 去掉 `data-tab-role="home"` 页签。点 Home 图标时 `setView("home")` 并 `activateHome()`，清掉主机页签的选中。
- 工程空列表走 `EntityCatalog` 的 `empty-state entity-catalog-empty`，文案用 `shell:operationProjectSidebarEmpty`。
- 版本号和更新按钮包在 `.sidebar-footer-meta`，用 `margin-left: auto` 贴在页脚右侧。

## 设计

- 页签栏只留当前视图的会话页签和加号。不再有 Home 页签。
- Home 侧栏空态与主机、集群列表同一套 `empty-state`。
- 版本号在侧栏右下角。有新版本时，更新按钮紧挨版本号，同在这一处。

## 任务

- [ ] 去掉 Home 页签，空列表用 EntityCatalog，版本号右对齐。先改会失败的断言再改界面。
