/**
 * Cross-run formal snapshot store for Compass (Asia/Shanghai reportDate).
 * Same-day resume/force does not create a second formal for same product+window.
 */
import fs from "node:fs";
import path from "node:path";
import type { ProductSnapshot } from "../../domain/index.js";
import { selectFormalSnapshots } from "../../rules/snapshots.js";

export type FormalSnapshotIndex = {
  schemaVersion: 1;
  byProduct: Record<
    string,
    {
      snapshots: ProductSnapshot[];
    }
  >;
};

function defaultIndexPath(cwd = process.cwd()): string {
  return path.resolve(cwd, ".data", "competitor-monitor", "formal-snapshots", "index.json");
}

export function resolveFormalSnapshotIndexPath(cwd = process.cwd()): string {
  return process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX?.trim()
    ? path.resolve(cwd, process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX.trim())
    : defaultIndexPath(cwd);
}

export async function loadFormalSnapshotIndex(
  indexPath = resolveFormalSnapshotIndexPath(),
): Promise<FormalSnapshotIndex> {
  try {
    const raw = JSON.parse(await fs.promises.readFile(indexPath, "utf8")) as FormalSnapshotIndex;
    if (!raw.byProduct) return { schemaVersion: 1, byProduct: {} };
    return raw;
  } catch {
    return { schemaVersion: 1, byProduct: {} };
  }
}

export async function saveFormalSnapshotIndex(
  index: FormalSnapshotIndex,
  indexPath = resolveFormalSnapshotIndexPath(),
): Promise<void> {
  await fs.promises.mkdir(path.dirname(indexPath), { recursive: true });
  const tmp = `${indexPath}.${process.pid}.tmp`;
  await fs.promises.writeFile(tmp, JSON.stringify(index, null, 2), "utf8");
  await fs.promises.rename(tmp, indexPath);
}

/**
 * Upsert a snapshot. If a formal already exists for productId+reportDate+schemaWindowKey,
 * mark the new one auxiliary (idempotent same-day).
 */
export async function upsertFormalSnapshot(
  snapshot: ProductSnapshot,
  indexPath = resolveFormalSnapshotIndexPath(),
): Promise<{ stored: ProductSnapshot; roleAssigned: "formal" | "auxiliary"; history: ProductSnapshot[] }> {
  const index = await loadFormalSnapshotIndex(indexPath);
  const bucket = index.byProduct[snapshot.productId] ?? { snapshots: [] };
  const sameDayFormal = bucket.snapshots.find(
    (s) =>
      s.role === "formal" &&
      s.reportDate === snapshot.reportDate &&
      s.source === "compass" &&
      (s.schemaWindowKey ?? "") === (snapshot.schemaWindowKey ?? ""),
  );

  let stored: ProductSnapshot = { ...snapshot };
  if (sameDayFormal && snapshot.role === "formal") {
    stored = { ...snapshot, role: "auxiliary" };
  }

  // Replace identical snapshotId if re-written
  bucket.snapshots = bucket.snapshots.filter((s) => s.snapshotId !== stored.snapshotId);
  bucket.snapshots.push(stored);
  index.byProduct[snapshot.productId] = bucket;
  await saveFormalSnapshotIndex(index, indexPath);

  return {
    stored,
    roleAssigned: stored.role,
    history: selectFormalSnapshots(bucket.snapshots),
  };
}

export async function getFormalHistory(
  productId: string,
  indexPath = resolveFormalSnapshotIndexPath(),
): Promise<ProductSnapshot[]> {
  const index = await loadFormalSnapshotIndex(indexPath);
  const snaps = index.byProduct[productId]?.snapshots ?? [];
  return selectFormalSnapshots(snaps);
}

export async function listTrackedProductIds(
  indexPath = resolveFormalSnapshotIndexPath(),
): Promise<string[]> {
  const index = await loadFormalSnapshotIndex(indexPath);
  return Object.keys(index.byProduct);
}
