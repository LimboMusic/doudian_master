/**
 * Live vs fixture observation pack path isolation.
 * Live runs write/read evidence/normalized-observation.json;
 * fixture runs keep evidence/fixture.json (+ fixtureId).
 */

import type { WorkflowStore } from "../../operations/runtime/store.js";
import type { FixturePack } from "./fixtures.js";

export const NORMALIZED_OBSERVATION_PATH = "evidence/normalized-observation.json";
export const FIXTURE_PACK_PATH = "evidence/fixture.json";
export const FIXTURE_ID_PATH = "evidence/fixture-id.json";

export function observationPackPath(opts: { fixtureId?: string | null }): string {
  return opts.fixtureId ? FIXTURE_PACK_PATH : NORMALIZED_OBSERVATION_PATH;
}

/**
 * Read observation pack with compatibility for older live runs that wrote fixture.json.
 */
export async function readObservationPack<T = FixturePack>(
  store: WorkflowStore,
  runId: string,
  opts: { fixtureId?: string | null },
): Promise<T | null> {
  if (opts.fixtureId) {
    return store.readJsonArtifact<T>(runId, FIXTURE_PACK_PATH);
  }
  const live = await store.readJsonArtifact<T>(runId, NORMALIZED_OBSERVATION_PATH);
  if (live) return live;
  // Compat: pre-migration live runs
  return store.readJsonArtifact<T>(runId, FIXTURE_PACK_PATH);
}

export async function writeObservationPack(
  store: WorkflowStore,
  runId: string,
  pack: unknown,
  opts: { fixtureId?: string | null },
): Promise<string> {
  const path = observationPackPath(opts);
  await store.writeJsonArtifact(runId, path, pack);
  return path;
}

export function observationEvidenceRef(opts: { fixtureId?: string | null }): string {
  return observationPackPath(opts);
}
