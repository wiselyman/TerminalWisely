# Home 侧栏收起、默认打开、网页定位

## 要保住的旧行为

- 主机、K8s、数据库视图的侧栏收起仍按原来的会话标记和 Home 展开标记。
- 数据库视图在 Home 打开时侧栏保持展开。
- 已记住的 `k8s` 视图冷启动仍进入 K8s；已记住的数据库视图仍回到主机列表。
- 未绑定项目的 Home 仍有网页、命令、文件页签。
- 已绑定项目时不显示「网页」页签，地址来自项目系统地址。

## 架构

- 侧栏是否收起：`src/lib/aiEngineer/homeSidebarCollapse.ts`。Home 视图不再强制展开，沿用 `manualExpandOnHome`。
- 冷启动视图：`src/stores/sidebarViewStore.ts` 的 `loadView`。没有记住的视图时为 `home`，并让 `homeOpen` 与视图一致。
- 网页白屏：`src/components/home/HomeWorkspace.tsx` 在子 WebView 就绪后再导航；窗口尺寸变化后再把表面显示出来。

## 设计

- 点标题栏收起：Home 下列表收进窄栏，再点展开。
- 第一次打开应用：左侧是项目列表，中间是 Home 工作区。
- 选中带系统地址的项目：地址栏是该地址，中间加载该页。放大窗口后页面仍铺在中间区域。
