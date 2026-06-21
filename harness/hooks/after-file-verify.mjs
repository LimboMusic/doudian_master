#!/usr/bin/env node
/**
 * afterFileEdit：对命中路径的源码保存后运行验证命令，成功则写入 .data/harness-verify.json
 * 需 HARNESS_AFTER_EDIT_VERIFY=1（默认关闭，避免每次保存全量 build）
 * stdin: { file_path, edits? }
 */
import { relative } from "node:path";
import { runHook, readInput, emitEmpty } from "../lib/io.mjs";
import {
  gitRootFromFile,
  fileTriggersAfterEditVerify,
  isAfterEditVerifyEnabled,
  runVerifyAndRecordEvidence,
} from "../lib/verify-evidence.mjs";

runHook(() => {
  if (!isAfterEditVerifyEnabled()) {
    emitEmpty();
    return;
  }

  const { data } = readInput();
  const filePath = typeof data.file_path === "string" ? data.file_path : "";
  if (!filePath) {
    emitEmpty();
    return;
  }

  const root = gitRootFromFile(filePath);
  if (!root) {
    emitEmpty();
    return;
  }

  if (!fileTriggersAfterEditVerify(filePath, root)) {
    emitEmpty();
    return;
  }

  const rel = relative(root, filePath).replace(/\\/g, "/");

  runVerifyAndRecordEvidence(root, {
    trigger: "afterFileEdit",
    trigger_file: rel,
  });

  emitEmpty();
}, {});
