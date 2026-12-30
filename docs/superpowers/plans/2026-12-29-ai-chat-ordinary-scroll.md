# AI 聊天按普通 Agent 聊天滚动

> **For agentic workers:** 当轮缺陷。先写会失败的回归测试，看到失败，再改代码。计划没写的行为不加。

**缺陷：** AI 聊天里文字跳动、滚动不正常。用户用触控板慢慢往上滚时，视口被拽回底部；同一轮回答里工具调用结束后，即使用户已经在读上文，下一段输出又把视口拉回底部。

**取证（Playwright，流式模拟）：**

- 流式输出中连续 16 次 `deltaY: -12` 的上滚，每次之后距离底部仍是 0。原因：强制跟随要求单次 `|deltaY| >= 48` 才放手，小于这个值的滚轮被丢掉，下一次增高又 `pinChatToBottom`。
- 回答结束后的 8 秒 settle 窗口里，同样的小幅上滚先离开底部，随后又被拽回 `dist: 0`。
- 用户已经上滚离开底部后，流式气泡结束、同一轮再次进入 busy/streaming，视口从中段跳回底部。原因：`busy || hasStreamingAssistant` 的 effect 每次都把 `userReleasedFollow` 清掉并重新贴底。

普通 Agent 聊天的滚动：人停在底部时，新文字跟着走；人往上滚离开底部后，视口停在正在读的位置，新文字在下方继续出现；滚回底部后恢复跟随；用户发出下一条消息时再回到底部。

## 要保住的旧行为

- 打开聊天、切换线程、从停靠恢复时，仍贴到最新一条。
- 用户停在底部时，流式增高和窗口缩放后，距离底部不超过 120px。
- 用户用一次足够大的上滚离开底部后，后续流式增高不把 `scrollTop` 拉回去（现有 `wheel away from bottom does not re-pin`）。
- 没有滚轮、只是布局把 `scrollTop` 甩到中段时，若用户仍在跟随，后续增高仍贴回底部（现有 `mid yank without wheel re-pins`）。
- 上一轮结束后用户在读中段，用户发出的新一轮回答重新贴到底部（现有 `a new response re-pins`）。
- 窗口缩放时，正在读中段的位置保持；模型菜单打开和切换模型不甩滚动。
- 长表格、半截表行、代码围栏的 markdown 稳定逻辑不变。

## 架构

| 职责 | 文件 |
|---|---|
| 放手判定 | `src/lib/aiEngineer/chatScroll.ts`：向上滚且视口将离开底部跟随带时放手。不再用单次 48px 门槛挡住触控板。`shouldForceChatFollow` 在用户已放手时仍为 false。 |
| 面板接线 | `src/components/aiEngineer/AiEngineerPanel.tsx`：滚轮累计位移，离开跟随带才放手。同一轮 `busy` 保持为 true 时，流式气泡的开始/结束不得清掉用户放手。只有 `busy` 从 false 变为 true（新一轮）或用户滚回底部，才恢复跟随。 |
| 回归 | `src/lib/aiEngineer/chatScroll.test.ts`、`e2e/ai-chat-scroll-maximize.spec.ts`。 |
| 闸门 | `scripts/smoke-product-checklist.mjs` 的滚动标记与 `docs/TEST_MATRIX.md` 的聊天滚动行。 |

不改 markdown 渲染、不改消息存储、不改终端滚动。

## 设计

用户在 AI 聊天里看一段正在生成的回答。

- 视口在底部：新文字出现后，最新一行仍在底部可见。
- 触控板连续小幅上滚，累计离开底部跟随带（120px）后：视口停住，后续文字在下方增加，正在读的那一行不跳走。
- 同一轮里命令卡片出现或下一段回答开始：若用户已经离开底部，视口仍停在原处。
- 用户滚回底部：恢复跟随。
- 用户发出下一条消息：视口回到底部并跟随新回答。
- 回答刚结束的几秒内，用户上滚同样停住，不被 settle 拽回。

没有单独的提示文案。滚动位置本身就是反馈。

## Tasks

### Task 1: 小幅上滚与同一轮工具边界

- [x] 写会失败的测试：`chatScroll.test.ts` 断言小幅上滚在离开跟随带后放手；`e2e/ai-chat-scroll-maximize.spec.ts` 两条——流式中连续小幅上滚后距离底部大于 120px 且再增高也不回到底部；用户离开底部后，流式结束再开始且 busy 仍在，`scrollTop` 保持。
- [x] 运行对应测试，看到失败。
- [x] 改 `chatScroll.ts` 与 `AiEngineerPanel.tsx`，再跑通过。同步更新仍检查旧标记的 smoke 与现有 e2e 标记。

### Task 2: 收口

- [x] 更新 `docs/TEST_MATRIX.md`。删除诊断用的临时 spec。`node scripts/check-no-agent-hardcoding.mjs` 与 `./scripts/run-all-tests.sh` 通过。
