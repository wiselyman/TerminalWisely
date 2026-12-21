# Files 列表表头整格可点排序

> **For agentic workers:** 当轮缺陷。先写会失败的测试，看到失败，再改代码。计划没写的行为不加。

**缺陷：** Files 列表的「名称」「种类」「上次打开日期」只有文字本身是按钮，鼠标要落在字上才能排序；列与列之间没有分隔，列之间的空白点了没反应。访达的表头是每列一整格，格与格之间有竖分隔线，落在格内任何位置都能排序。

## 要保住的旧行为

- Files 列表仍是图标、名称、种类、上次打开日期四列，表头与行用同一套列宽，表头文字与行里文字左对齐。
- 打开目录时默认「上次打开日期」降序，`aria-sort` 为 `descending`。
- 点同一列再点一次在升序、降序之间切换；点另一列从升序开始。文件夹仍在文件前面。
- 表头按钮仍有 `data-testid="local-fs-sort-name|kind|opened"`，列仍是 `role="columnheader"`，名称仍是「名称」「种类」「上次打开日期」/ Name、Kind、Date Last Opened。
- MarkWisely 文件选择器复用 `.local-fs-list-header` 的单列表头，外观不变。
- 网格视图不变。

## 架构

| 职责 | 文件 |
|---|---|
| 表头结构 | `src/components/LocalFsContentsView.tsx`：可排序表头加 `is-sortable` 类；排序标记放在按钮内文字右侧的独立 `span`。 |
| 表头样式 | `src/styles/desktop.css`：`[role="columnheader"]` 向左右各伸进半个列间距，相邻列头之间画 `--tw-border` 竖线；按钮铺满整格。`src/styles/files.css`：`.local-fs-list-header.is-sortable` 取消上下内边距，改由按钮撑高，保证整格高度都可点。 |
| 测试 | `src/lib/filesListChromeContract.test.ts` 断言整格与分隔线样式；`e2e/local-fs.spec.ts` 点格子右下角能排序、相邻列头按钮之间没有空隙。视觉基线 `local-files-*` 随样式更新。 |

只改 Files 列表表头。不拆文件，不加新 token，颜色用已有 `--tw-border`、`--tw-fg`、`--tw-accent`、`--tw-surface`。

## 设计

用户路径：打开 Files，切到列表视图。

- 表头分成三格：名称、种类、上次打开日期。相邻两格之间有一条细竖线，用已有 `--tw-border`，深浅主题都看得见。
- 鼠标移到格内任何位置，整格底色变成与列表行悬停相同的浅色，指针是手形。点下去就按这一列排序。
- 当前排序列在格子右侧显示 ▲ 或 ▼，文字仍在左侧，与下面行的文字对齐。
- 没有加载、失败状态；排序是本地操作。

## Tasks

### Task 1: 表头整格可点并有分隔

- [ ] **Step 1: 写会失败的测试**
  - `filesListChromeContract.test.ts`：列头按钮 `width: 100%`；相邻列头 `border-left: 1px solid var(--tw-border)`；`.local-fs-list-header.is-sortable` 存在且 `padding-block: 0`；表头组件含 `is-sortable`。
  - `e2e/local-fs.spec.ts`：点「种类」格子右下角（离文字最远处）后 `aria-sort` 为 `ascending`；名称与种类按钮、种类与上次打开日期按钮之间水平空隙不超过 1px。
- [ ] **Step 2: 运行，看到失败**
  - `npm test -- --run src/lib/filesListChromeContract.test.ts`
  - `npx playwright test e2e/local-fs.spec.ts -g "sorts by name"`
- [ ] **Step 3: 改 `LocalFsContentsView.tsx`、`desktop.css`、`files.css`**
- [ ] **Step 4: 两条测试通过；更新 `local-files-*` 视觉基线并核对只有表头变化**
- [ ] **Step 5: `node scripts/check-no-agent-hardcoding.mjs`、`./scripts/run-all-tests.sh` 通过后提交并推送 `main`**
