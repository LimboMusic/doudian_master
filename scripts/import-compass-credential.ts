/**
 * Import Playwright storage-state into Windows DPAPI Compass credential file.
 *
 * Usage:
 *   npx tsx scripts/import-compass-credential.ts
 *   npx tsx scripts/import-compass-credential.ts --storage=.data/storage-state.json
 */
import path from "node:path";
import {
  importCompassCredentialFromStorageState,
  resolveCompassCredentialPath,
  redactCredentialForLogs,
} from "../src/features/competitor-monitor/adapters/compass/credentials.ts";
import { appConfig } from "../src/utils/config.ts";

function argValue(argv: string[], name: string): string | undefined {
  const prefix = `--${name}=`;
  const hit = argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const storage = argValue(argv, "storage") ?? appConfig.storageStatePath;
  const out = argValue(argv, "out") ?? resolveCompassCredentialPath();
  console.log("[compass-cred] importing storage-state → DPAPI");
  console.log("[compass-cred] storage:", path.basename(storage));
  console.log("[compass-cred] out:", path.basename(out));
  const audit = await importCompassCredentialFromStorageState({
    storageStatePath: path.resolve(storage),
    credentialPath: path.resolve(out),
  });
  console.log("[compass-cred] ok", JSON.stringify(redactCredentialForLogs(audit)));
}

main().catch((e) => {
  console.error("[compass-cred] failed:", e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
