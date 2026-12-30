# Files 再次打开目录时重新读取

> **For agentic workers:** 当轮缺陷。先写会失败的回归测试，看到失败，再改代码。计划没写的行为不加。不提交，除非用户要求。

**缺陷：** 切换目录后再打开同一个目录，Files 仍显示上次的列表。至少要做到再次打开时重新读取。

**取证：**
- 远程 Files 的右侧列表来自 `childrenCache`。`openDirectory` 发现该路径已有缓存就直接返回，不再调用 `list_remote_directory`。后退、上一级、面包屑、双击文件夹都走这里。
- `goBack` 的现有测试写明退回上一个目录时不再发起读取。
- 本机桌面 Files 的右侧在当前目录变化时会重新 `list_local_directory`。左侧树仍走同一份缓存。`toggleDirectory` 在缓存存在时展开文件夹也不再读取。
- Workbench 目录树离开再回来会整棵重读，收起再展开也会重读。这次不改 Workbench。
- 不增加文件系统监视，也不在停留于当前目录时轮询。

## 要保住的旧行为

- 第一次打开一个目录，列表仍是这次读取到的条目。
- 打开目录后当前路径变成该目录，选区清空，后退历史仍记下离开前的目录。
- 刷新按钮仍重读根目录、已展开文件夹和当前内容目录，并保持展开状态。
- 本机 Files 自己完成新建、改名、删除后，当前目录仍会更新。
- 切回已访问过的主机会话时，仍先显示该会话记下的目录和缓存列表，不因为切会话本身再读一次。
- Workbench 收起再展开、离开再回来时仍能看到后来出现的文件。
- 目录读取失败时，仍显示错误，不把别的主机的列表写进来。

## 架构

| 职责 | 文件 |
|---|---|
| 再次打开目录 | `src/stores/localFsStore.ts` 的 `openDirectory`：无论缓存是否存在，都重新列出该目录。读取完成前保留旧列表。 |
| 再次展开文件夹 | 同一文件的 `toggleDirectory`：展开时重新列出该文件夹。收起仍只收起。 |
| 回归 | `src/stores/localFsStore.openDirectory.test.ts` 覆盖再次打开和后退。新增展开已缓存文件夹的测试。`e2e/local-fs.spec.ts` 覆盖远程 Files 离开后再回来能看到新文件。 |
| 矩阵 | `docs/TEST_MATRIX.md` 的 Files 行补上再次打开目录会重新读取。 |

`LocalFsPanel`、`LocalDesktopFileManager`、Workbench 树的调用方式不改。`App.tsx` 不改。

## 设计

用户在 Files 里离开当前目录，再通过后退、上一级、面包屑或双击回到这个目录。右侧列表换成这次重新读到的内容。期间若已有旧列表，先留在屏幕上，读完后替换。左侧再次展开一个文件夹时，里面也是这次重新读到的内容。没有新的按钮或文案。停在当前目录不动时，外部新增的文件仍要等再次打开或点刷新才会出现。

## Tasks

### Task 1: 再次打开目录时重新读取

**Files:**
- Modify: `src/stores/localFsStore.ts`
- Modify: `src/stores/localFsStore.openDirectory.test.ts`
- Test: `src/stores/localFsStore.openDirectory.test.ts`

- [x] 写会失败的测试：缓存里已有 `/home/u` 时，再次 `openDirectory("/home/u")` 会再读一次，并把列表换成新条目。`goBack` 回到已缓存目录时也会再读一次。
- [x] 运行 `npm test -- --run src/stores/localFsStore.openDirectory.test.ts`，看到失败。
- [x] 删掉 `openDirectory` 里“缓存命中就返回”的分支。读取完成前保留旧缓存。
- [x] 把 `goBack` 测试改成断言会再次读取。给 `goUp` 测试补上这次读取的返回值。
- [x] 再跑这一层测试，看到通过。

### Task 2: 再次展开文件夹时重新读取

**Files:**
- Modify: `src/stores/localFsStore.ts`
- Modify: `src/stores/localFsStore.openDirectory.test.ts`

- [x] 写会失败的测试：文件夹已在缓存中且处于收起状态时，`toggleDirectory` 展开它会再读一次，子项换成新条目。
- [x] 运行同一测试文件，看到失败。
- [x] 删掉 `toggleDirectory` 里“缓存命中就返回”的分支。
- [x] 再跑这一层测试，看到通过。

### Task 3: 界面路径与收口

**Files:**
- Modify: `e2e/local-fs.spec.ts`
- Modify: `docs/TEST_MATRIX.md`

- [x] 写会失败的界面测试：远程 Files 进入 `logs` 后，在 `/home/e2e` 放入新文件，点后退，新文件出现，过程中不点刷新。
- [x] 运行 `bash scripts/e2e-playwright.sh e2e/local-fs.spec.ts`，看到这条失败。若 Task 1 已经让它通过，以单元测试的失败记录为准，这条用来确认界面。
- [x] 更新 `docs/TEST_MATRIX.md`。
- [x] `node scripts/check-no-agent-hardcoding.mjs` 通过。
- [x] 运行 `./scripts/run-all-tests.sh`，看到本次通过输出。
- [x] 用已有 Playwright 走远程 Files 的后退路径。Workbench 离开再回来的既有用例保持通过。
