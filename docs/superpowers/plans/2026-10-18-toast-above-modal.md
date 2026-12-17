# Toast 盖在 Modal 蒙层之上

## 要保住的旧行为

- Modal 仍用现有 `Modal` + `.modal-backdrop`，蒙层仍挡住背后内容。
- Toast 仍在右下角，成功/失败样式不变。
- 无 Modal 时 Toast 位置与样式不变。

## 架构

- 层级在 [`src/App.css`](src/App.css)：`.modal-backdrop` 当前 `z-index: 36000`，`.statusbar-toasts` 更低，故报错被挡住。
- 断言落在 [`src/lib/modalChrome.test.ts`](src/lib/modalChrome.test.ts)。

## 设计

- SSH 等对话框打开且连接失败时，右下角错误 Toast 必须压在蒙层之上、可读、可关。
- Toast 仍低于系统级极高层（如 40000 的特殊层）若存在冲突再另议；目标是高于普通 Modal 蒙层。

## 编码

- 先写会失败的 chrome 测试：toast z-index > modal-backdrop z-index。
- 再把 `.statusbar-toasts` 提到高于 `.modal-backdrop`。

## 测试

- `npm test -- --run src/lib/modalChrome.test.ts`
- 需要时跑 `./scripts/run-all-tests.sh`
