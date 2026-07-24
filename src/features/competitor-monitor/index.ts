import type { FeatureModule } from "../types.js";
import {
  COMPETITOR_MONITOR_DAILY,
  createCompetitorMonitorWorkflow,
} from "./workflow.js";
import { registerWorkflow, runOperationWorkflow } from "../../operations/index.js";

registerWorkflow(createCompetitorMonitorWorkflow());

/**
 * Manual toolbox wrapper — calls the same workflow entry as CLI/Web/Skill.
 * Does not maintain a second source of truth.
 */
export const competitorMonitorFeature: FeatureModule = {
  id: "competitor-monitor",
  displayName: "同行监控日报（只读 observe）",
  async run() {
    const fixtureId = process.env.COMPETITOR_MONITOR_FIXTURE?.trim() || "normal";
    const result = await runOperationWorkflow({
      workflowId: COMPETITOR_MONITOR_DAILY,
      trigger: "manual",
      mode: "observe",
      fixtureId,
      force: process.env.COMPETITOR_MONITOR_FORCE === "1",
    });
    console.log(JSON.stringify(result, null, 2));
  },
};

export { COMPETITOR_MONITOR_DAILY, createCompetitorMonitorWorkflow };
export * from "./domain/index.js";
export * from "./parser.js";
