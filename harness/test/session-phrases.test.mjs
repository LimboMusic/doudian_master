import { test } from "node:test";
import assert from "node:assert/strict";
import { matchPromptIntent } from "../lib/session-phrases.mjs";

test("单独『完成』触发收尾", () => assert.equal(matchPromptIntent("完成"), "session-end"));
test("『完成。』带标点仍触发收尾", () => assert.equal(matchPromptIntent("完成。"), "session-end"));
test("长句含『完成』不触发", () =>
  assert.equal(matchPromptIntent("帮我完成这个接口的实现"), null));
test("『提交』触发 commit", () => assert.equal(matchPromptIntent("提交"), "commit"));
test("『commit』触发 commit", () => assert.equal(matchPromptIntent("commit"), "commit"));
test("『git commit -m x』触发 commit", () =>
  assert.equal(matchPromptIntent("git commit -m x"), "commit"));
test("session-end 优先级高于 commit", () => assert.equal(matchPromptIntent("搞定"), "session-end"));
test("普通请求不触发", () => assert.equal(matchPromptIntent("帮我改 user 接口"), null));
test("空串返回 null", () => assert.equal(matchPromptIntent("  "), null));
