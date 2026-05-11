# Hook Reference

## Hook Inventory

| Hook | Trigger | Script | Key Behavior |
|------|---------|--------|--------------|
| `sessionStart` | New Composer/Agent session | `session-start-context.mjs` | Inject HANDOFF + protocol + runtime context |
| `stop` | Assistant stops (error/complete) | `agent-stop.mjs` | Update `last_agent_turn`; optional followup |
| `beforeSubmitPrompt` | User sends message | `prompt-session-end.mjs` | Detect end words; may block with `continue:false` |
| `postToolUse` | Tool succeeds | `post-tool-runtime.mjs` | Append success event to runtime |
| `postToolUseFailure` | Tool fails | `post-tool-failure-runtime.mjs` | Append failure event; increment counter |

## Detailed Hook Behaviors

### sessionStart

**Trigger:** New Cursor Agent session begins

**Actions:**
1. Load harness environment variables
2. Resolve repository root (from `workspace_roots` or git)
3. Read `HANDOFF.json` → inject as context
4. Read `AGENT_TASK_PROTOCOL.md` → inject as context
5. (Optional) Read `.data/harness-runtime.json` excerpt
6. (Optional) Read `AGENT_TODOLIST.md`
7. Generate git status + recent log summary

**Context Injected:**
- Git digest from last handoff
- Current task protocol
- Suggested next steps
- Recent commits

### stop

**Trigger:** Assistant turn ends (complete/error/stop)

**Actions:**
1. Load environment
2. Check frustration pattern (if `HARNESS_AUTO_MODE_SWITCH=1`)
   - Window: `HARNESS_FRUSTRATION_WINDOW_MS` (default 20min)
   - Threshold: `HARNESS_FRUSTRATION_MIN_HITS` (default 2 failures)
3. If frustrated and not already followed up:
   - Add `followup_message` to `HANDOFF.last_agent_turn`
   - Message suggests mode switch or asks clarifying questions
4. (Optional) If `HARNESS_STOP_CODE_REVIEW=1` and diff exists:
   - Add code review followup message

**Output:** `HANDOFF.json` with updated `last_agent_turn`

### beforeSubmitPrompt

**Trigger:** User submits a message

**Actions:**
1. Debounce check (prevents duplicate processing)
2. Detect end-session words:
   - "完成了", "结束", "收工", "交接", "handoff"
   - "保存进度", "今天到这", "done", "wrap up"
3. Detect protocol update words:
   - "更新协议", "同步任务协议", "/protocol"
4. If end word detected:
   - Run `harness:end` (or block if verification required)
5. If protocol word detected:
   - Parse message content (natural language or JSON)
   - Update `AGENT_TASK_PROTOCOL.md` intent anchor

**Blocking:**
- If `HARNESS_REQUIRE_VERIFY=1` and no valid verification:
  - Return `{continue: false, message: "Verification required..."}`

### postToolUse / postToolUseFailure

**Trigger:** After every tool execution

**Actions:**
1. Load environment
2. Append event to `.data/harness-runtime.json`:
   ```json
   {"type": "tool_use", "tool": "Read", "file": "...", "timestamp": "..."}
   ```
3. For failures, increment `tool_failure_total`

**Purpose:**
- Debugging trail
- Frustration detection (failure frequency)
- Usage analytics

## Utility Hooks

### afterFileEdit (Optional)

Trigger: After any file edit by agent

Script: `after-file-verify.mjs`

Actions:
- If `HARNESS_AFTER_EDIT_VERIFY=1`:
  - Run `HARNESS_VERIFY_CMD`
  - Update `.data/harness-verify.json`

### preToolSafety (Optional)

Trigger: Before Shell tool execution

Script: `pre-tool-safety.mjs` or `before-shell-safety.mjs`

Actions:
- Audit command for dangerous patterns
- May block or warn

## Hook Configuration

### Loop Limits

Some hooks have `loop_limit` to prevent infinite loops:

```json
{
  "hooks": {
    "stop": {
      "command": "...",
      "loop_limit": 3
    }
  }
}
```

### Exit Codes

Hooks communicate via exit codes and stdout:

| Exit | Meaning |
|------|---------|
| 0 | Success (continue) |
| 1 | Block with `continue:false` |
| Other | Error (may be retried) |

### Debouncing

Controlled via environment:

- `HARNESS_DEBOUNCE_SHORT_MS`: 8000 (8s) - for quick successive events
- `HARNESS_DEBOUNCE_MS`: 45000 (45s) - for end-session detection
- `HARNESS_AGENT_STOP_DEBOUNCE_MS`: 12000 (12s) - for stop hook

## Hook Wrapper

For tracking usage statistics, hooks can be wrapped:

```json
{
  "hooks": {
    "sessionStart": {
      "command": "node harness/lib/run-hook.mjs sessionStart harness/hooks/session-start-context.mjs"
    }
  }
}
```

The wrapper:
1. Times execution
2. Records success/failure
3. Updates `.data/hook-usage.json`
4. Generates Markdown report (if enabled)
