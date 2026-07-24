/**
 * Lightweight Compass preflight: auth + minimal schema check.
 */
import { makeError, OperationWorkflowError } from "../../../../operations/runtime/errors.js";
import type { OperationError } from "../../../../operations/types.js";
import {
  auditCompassCredential,
  loadCompassCredential,
  resolveCompassCredentialPath,
  type CompassCredentialAudit,
} from "./credentials.js";
import { compassFetch, loadContract } from "./client.js";
import { COMPASS_PAGES } from "./contract.js";
import {
  parseRankRows,
  validateRankSchema,
  type CompassSourceStatus,
} from "./parse.js";

export type CompassPreflightResult = {
  status: CompassSourceStatus;
  audit: CompassCredentialAudit;
  httpStatus?: number;
  schemaOk?: boolean;
  schemaMissing?: string[];
  repairHint?: string;
  evidenceId: string;
  error?: OperationError;
};

export async function runCompassPreflight(opts?: {
  credentialPath?: string;
  /** Injected fetch result for tests */
  probe?: () => Promise<{
    authFailure: boolean;
    status: number;
    json: unknown | null;
    bodyText: string;
  }>;
}): Promise<CompassPreflightResult> {
  const credentialPath = opts?.credentialPath ?? resolveCompassCredentialPath();
  const evidenceId = `ev-compass-preflight-${Date.now()}`;

  let audit = auditCompassCredential(credentialPath);
  if (!audit.credentialPresent) {
    const error = makeError(
      "credential_expired",
      "compass_credential_missing",
      "Compass DPAPI credential file missing",
      {
        retryable: false,
        details: {
          repair: "Run: npx tsx scripts/import-compass-credential.ts",
          pathBasename: audit.pathBasename,
        },
      },
    );
    return {
      status: "credential_expired",
      audit,
      repairHint: "Import storage-state into COMPETITOR_COMPASS_CREDENTIAL_PATH via DPAPI",
      evidenceId,
      error,
    };
  }

  try {
    const bundle = await loadCompassCredential(credentialPath);
    audit = auditCompassCredential(credentialPath, bundle);

    const probeResult = opts?.probe
      ? await opts.probe()
      : await compassFetch(bundle, {
          pathOrUrl: COMPASS_PAGES.productRank,
          method: "GET",
        });

    if (probeResult.authFailure || probeResult.status === 401 || probeResult.status === 403) {
      const error = makeError(
        "credential_expired",
        "compass_credential_expired",
        "Compass preflight auth failed",
        {
          retryable: false,
          details: {
            httpStatus: probeResult.status,
            repair: "Re-login 抖店 and re-import compass credential",
          },
        },
      );
      return {
        status: "credential_expired",
        audit,
        httpStatus: probeResult.status,
        repairHint: "Re-login and re-run import-compass-credential",
        evidenceId,
        error,
      };
    }

    // HTML shell is OK for preflight reachability; schema check uses JSON if present
    if (probeResult.json) {
      const rows = parseRankRows(probeResult.json);
      const schema = validateRankSchema(rows);
      if (!schema.ok && rows.length === 0) {
        // Page HTML without list JSON — degraded but not credential_expired
        return {
          status: "degraded",
          audit,
          httpStatus: probeResult.status,
          schemaOk: false,
          schemaMissing: schema.missing,
          repairHint: "Use network probe to freeze XHR contract; page reachable",
          evidenceId,
        };
      }
      if (!schema.ok) {
        return {
          status: "degraded",
          audit,
          httpStatus: probeResult.status,
          schemaOk: false,
          schemaMissing: schema.missing,
          repairHint: `Schema mismatch vs ${loadContract().contractVersion}`,
          evidenceId,
        };
      }
      return {
        status: "available",
        audit,
        httpStatus: probeResult.status,
        schemaOk: true,
        evidenceId,
      };
    }

    // Reachable HTML (logged-in shell)
    if (probeResult.status >= 200 && probeResult.status < 400) {
      return {
        status: "degraded",
        audit,
        httpStatus: probeResult.status,
        schemaOk: false,
        schemaMissing: ["json_body"],
        repairHint: "Preflight reached page; freeze XHR via probe-compass-rank for full schema",
        evidenceId,
      };
    }

    return {
      status: "unavailable",
      audit,
      httpStatus: probeResult.status,
      repairHint: "Compass unreachable",
      evidenceId,
      error: makeError("data_unavailable", "compass_unreachable", "Compass preflight HTTP failure", {
        retryable: true,
        details: { httpStatus: probeResult.status },
      }),
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/missing|DPAPI|decrypt|Unprotect/i.test(msg)) {
      const error = makeError(
        "credential_expired",
        "compass_credential_unreadable",
        msg,
        { retryable: false },
      );
      return {
        status: "credential_expired",
        audit,
        repairHint: "Re-import credential on this Windows user profile",
        evidenceId,
        error,
      };
    }
    throw e instanceof OperationWorkflowError
      ? e
      : new OperationWorkflowError(
          makeError("data_unavailable", "compass_preflight_error", msg, { retryable: true }),
        );
  }
}

export function throwIfCredentialExpired(result: CompassPreflightResult): void {
  if (result.status === "credential_expired" && result.error) {
    throw new OperationWorkflowError(result.error);
  }
}
