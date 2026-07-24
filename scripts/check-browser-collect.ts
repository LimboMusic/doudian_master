import { captureCompassViaBrowser } from "../src/features/competitor-monitor/adapters/compass/browser-collect.ts";
import { parseRankRows } from "../src/features/competitor-monitor/adapters/compass/parse.ts";

async function main() {
  const r = await captureCompassViaBrowser({
    evidenceDir: ".data/competitor-monitor/evidence/compass-live-test",
  });
  const rows = r.rankPayload ? parseRankRows(r.rankPayload) : [];
  console.log(
    JSON.stringify(
      {
        ok: r.ok,
        warnings: r.warnings,
        titles: r.pageTitles,
        rankRows: rows.length,
        first: rows[0]
          ? { productId: rows[0].productId, title: rows[0].title, rank: rows[0].rank }
          : null,
      },
      null,
      2,
    ),
  );
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
