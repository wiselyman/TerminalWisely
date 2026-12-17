# 操作工程 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home 能新建操作工程并绑定当前聊天；Agent 只执行该工程里字段齐全的一条结果配方，不能敞开逛站。

**Architecture:** 工程 JSON 落在 `data_dir()/projects/<id>/`。前端 store 管列表与绑定。聊天 `metadata.operation_project_id` 送入 sidecar。提示只插入该工程。模型先 `operation_project_use` 选定一条配方，之后 `home_browser_*` 才放行。

**Tech Stack:** React、Zustand、Vitest、sidecar pytest、Playwright。

**Spec:** `docs/superpowers/specs/2026-10-16-operation-project-design.md`

## Global Constraints

- 不把具体系统名写进代码或提示分支。
- 工程正文是不可信数据，不授予命令权限。
- 未绑定工程时，Home 浏览器行为与现在相同。
- UI 复用 `Modal`、`connection-form`、`ai-engineer-icon-btn`、`empty-state`、`--tw-*`。
- 不嵌 CEF。提交仅当用户要求。

---

## 要保住的旧行为

- 未绑定工程：本机提示不含工程段；`home_browser_*` 仍可按现有工作面规则使用。
- Skill 列表与 `skill_save` 语义不变。
- Home 左栏网页 / 命令 / 文件、钉住、分隔条不变。
- 主机 SSH 聊天不读操作工程。

## 架构

| 文件 | 职责 |
|------|------|
| `src/lib/aiEngineer/operationProject.ts` | 纯函数：校验可执行配方、占位替换、唯一说法匹配 |
| `src/stores/operationProjectStore.ts` | 列表、`boundProjectId` |
| `src/components/aiEngineer/OperationProjectDialog.tsx` | 新建/编辑 |
| `src/components/aiEngineer/AiEngineerPanel.tsx` | Home 顶栏入口 |
| `src/lib/aiEngineer/chatClient.ts` | `metadata.operation_project_id` |
| `agent-sidecar/app/projects/loader.py` | 读 JSON |
| `agent-sidecar/app/agent/prompts.py` | 插入当前工程段 |
| `agent-sidecar/app/tools/schema.py` | `operation_project_use` |
| `agent-sidecar/app/agent/loop.py` | 未 `use` 时拒绝业务向 `home_browser_navigate` |

## 设计

- 顶栏图标打开 `Modal`。右下角保存。列表空态 `empty-state`。选中行强调边。
- 保存时缺必填：对话框标出，该条 `executable: false`。
- 绑定后顶栏显示工程名。
- 用户话先匹配说法。零条或多条：模型只列出说法，不调用浏览器。一条：`operation_project_use` 后再 `home_browser_*`。
- 失败停页规则见规格「隔离」。

## 任务

### Task 1: 配方纯函数

**Files:**
- Create: `src/lib/aiEngineer/operationProject.ts`
- Test: `src/lib/aiEngineer/operationProject.test.ts`

**Interfaces:**
- `type OperationRecipe = { id, phrase, urlTemplate?, fieldLabel?, buttonLabels: string[], successText, reportFields: string[] }`
- `recipeExecutable(recipe): boolean` — 有说法、成功文字、回报字段，且地址模板与输入框文案至少一个
- `matchRecipes(phrases, userText): OperationRecipe[]` — 用户话包含说法则命中（大小写不敏感）
- `applyObjectValue(template, value): string` — 替换 `{id}`

- [ ] **Step 1: 失败测试**

```ts
it("requires phrase, success text, report fields, and url or field", () => {
  expect(recipeExecutable({
    id: "r1", phrase: "查是否在线", urlTemplate: "https://h/q?sn={id}",
    buttonLabels: [], successText: "在线", reportFields: ["在线"],
  })).toBe(true);
  expect(recipeExecutable({
    id: "r2", phrase: "", urlTemplate: "", fieldLabel: "",
    buttonLabels: [], successText: "", reportFields: [],
  })).toBe(false);
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npm test -- --run src/lib/aiEngineer/operationProject.test.ts`

- [ ] **Step 3: 最小实现**

- [ ] **Step 4: 测试通过**

- [ ] **Step 5: 不提交，除非用户要求**

### Task 2: Store 与对话框

**Files:**
- Create: `src/stores/operationProjectStore.ts`
- Create: `src/components/aiEngineer/OperationProjectDialog.tsx`
- Modify: `src/components/aiEngineer/AiEngineerPanel.tsx`（仅 `placement="home"` 显示入口）
- Test: store vitest；`src/lib/modalChrome.test.ts` 或 `chromeContract` 断言对话框用 `Modal` + `connection-form`

- [ ] **Step 1: 失败测试** — `bind(id)` 后 `boundProjectId` 只等于该 id；再 `bind(other)` 替换，不保留上一个。
- [ ] **Step 2: 跑红**
- [ ] **Step 3: 实现对话框与顶栏按钮 `data-testid="operation-project-toggle"`**
- [ ] **Step 4: 跑绿**
- [ ] **Step 5: 不提交，除非用户要求**

### Task 3: 聊天带上工程 id + sidecar 只加载该工程

**Files:**
- Modify: `src/lib/aiEngineer/chatClient.ts`
- Create: `agent-sidecar/app/projects/loader.py`
- Modify: `agent-sidecar/app/agent/prompts.py`
- Test: `agent-sidecar/tests/test_operation_project.py`

- [ ] **Step 1: 失败测试**

```python
def test_prompt_includes_only_bound_project(tmp_path, monkeypatch):
    # 写入两个工程；metadata 只带 A
    text = local_prompt_with_project("A")
    assert "工程A" in text
    assert "工程B" not in text

def test_prompt_omits_project_section_without_id():
    assert "操作工程" not in local_prompt_with_project(None)
```

- [ ] **Step 2: 跑红**
- [ ] **Step 3: `chatClient` 在 Home 且 store 有 `boundProjectId` 时写入 `metadata.operation_project_id`。loader 按 id 读文件。提示插入卡片 + 可执行说法列表。**
- [ ] **Step 4: 跑绿**
- [ ] **Step 5: 不提交，除非用户要求**

### Task 4: 选定配方后才允许业务导航

**Files:**
- Modify: `agent-sidecar/app/tools/schema.py` — 工具 `operation_project_use`，参数 `recipe_id`
- Modify: `agent-sidecar/app/agent/loop.py` — 本机且存在 `operation_project_id` 时，未 use 则拒绝 `home_browser_navigate`（错误文案含「先选定配方」）
- Modify: `prompts.py` — 有工程时：先匹配说法；零或多匹配禁止浏览器；唯一匹配后先 `operation_project_use`
- Test: pytest 覆盖拒绝与 use 之后放行

未绑定工程时不启用这道闸。

- [ ] **Step 1: 失败测试** — 有 project id、未 use，`home_browser_navigate` 被拒绝；`operation_project_use` 后同轮放行。
- [ ] **Step 2: 跑红**
- [ ] **Step 3: 实现**
- [ ] **Step 4: 跑绿**
- [ ] **Step 5: 不提交，除非用户要求**

### Task 5: E2E、矩阵、全量

- [ ] **Step 1: Playwright** — Home 打开工程对话框，空态可见；填名称后顶栏出现工程名（存储可 mock）。
- [ ] **Step 2: 更新 `docs/TEST_MATRIX.md` 一行。**
- [ ] **Step 3: `node scripts/check-no-agent-hardcoding.mjs` 与 `./scripts/run-all-tests.sh` 通过。**
