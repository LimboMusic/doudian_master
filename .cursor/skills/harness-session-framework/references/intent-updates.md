# Intent update methods (legacy protocol mode)



> **Applies only when `HARNESS_HOT_STATE=protocol`.**  

> In OpenSpec mode (reference default), update `openspec/changes/<name>/tasks.md` instead — see [hot-state-openspec.md](hot-state-openspec.md).



In reference superscope-services, protocol sync is **disabled by default** (`HARNESS_SKIP_PROTOCOL_INTENT_SYNC=1`, `HARNESS_SKIP_PROTOCOL_USER_INTENT=1`).



## Method 1: User commands



Messages starting with:



- `更新协议` / `同步任务协议` / `/protocol`



Example:



```text

更新协议

当前功能：抖店自动化

已完成：登录模块重构

下一步：1) 测试飞鸽工作台 2) 优化错误处理

阻塞：无

```



Handled by `prompt-session-end.mjs` → `protocol-intent-user-prompt.mjs`.  

Disabled when `HARNESS_SKIP_PROTOCOL_USER_INTENT=1`.



## Method 2: Assistant JSON block



End assistant response with:



```xml

<agent_protocol_intent>

{"active_feature":"doudian-automation","completed_steps":["login refactor"],"next_steps":["test feige workspace"],"blocked_on":"","recent_notes":""}

</agent_protocol_intent>

```



Handled by `after-agent-response.mjs` → replaces **`harness:intent`** body only.  

Disabled when `HARNESS_SKIP_PROTOCOL_INTENT_SYNC=1`.



## Keep intent small



After updating intent, verify size:



```bash

node -e "

import { extractIntentSection } from './harness/lib/agent-protocol-md.mjs';

import { readFileSync } from 'node:fs';

const s = extractIntentSection(readFileSync('AGENT_TASK_PROTOCOL.md','utf8'));

console.log('intent chars:', s.length);

"

```



Target **≤4_000 chars**. Move tables and copy-paste prompts to `docs/`.



## OpenSpec equivalent



| Protocol action | OpenSpec action |

|-----------------|-----------------|

| Update intent block | Check/uncheck `- [x]` in `tasks.md` |

| User `/protocol` | Edit `tasks.md` or send `/opsx:apply` |

| `<agent_protocol_intent>` | Not used — progress in git-tracked tasks |


