# Home 侧栏视图与工程列表

## 要保住的旧行为

- 点标题栏 Home 页签不把侧栏从数据库切走。
- Hosts / K8s / 数据库的加号仍是 SSH、集群、数据库连接。
- Home + 主机/K8s 仍收起侧栏；Home + 数据库仍展开。

## 架构

- `SidebarView` 增加 `home`。
- `chromeNewAction("home")` 为 `project`。
- Home 视图侧栏不收起，列出操作工程。
- 视图图标顺序：Home、主机、K8s、数据库。

## 设计

- Home 小图标在主机图标前，样式与现有 `chrome-sidebar-view-btn` 相同。
- 选中 Home 视图：左栏工程列表，工作区是本机 Home。点一行即绑定。空列表 `empty-state`。
- 该视图下标题栏加号打开工程对话框。
