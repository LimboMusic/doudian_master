/**
 * Windows DPAPI credential provider for 电商罗盘.
 * Secrets never enter logs, reports, Agent inputs, or Git.
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { appConfig } from "../../../../utils/config.js";
import { COMPASS_BASE_URL_DEFAULT } from "./contract.js";

export const COMPASS_CREDENTIAL_SCHEMA_VERSION = 1 as const;
export const DEFAULT_COMPASS_CREDENTIAL_REL = path.join(".data", "secrets", "compass-credential.dpapi");

export type CompassCookie = {
  name: string;
  value: string;
  domain?: string;
  path?: string;
  expires?: number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "Strict" | "Lax" | "None";
};

/** Versioned plaintext bundle (only while in memory / before DPAPI). */
export type CompassCredentialBundle = {
  schemaVersion: typeof COMPASS_CREDENTIAL_SCHEMA_VERSION;
  importedAt: string;
  source: "storage-state" | "manual" | "probe";
  baseUrl: string;
  cookies: CompassCookie[];
  headers?: Record<string, string>;
  csrfToken?: string;
};

/** Safe audit fields — never include cookie/token values. */
export type CompassCredentialAudit = {
  credentialPresent: boolean;
  pathBasename: string;
  schemaVersion: number | null;
  cookieCount: number | null;
  source: string | null;
  importedAt: string | null;
  platform: NodeJS.Platform;
};

export function resolveCompassCredentialPath(cwd = process.cwd()): string {
  const fromEnv = process.env.COMPETITOR_COMPASS_CREDENTIAL_PATH?.trim();
  if (fromEnv) {
    return path.isAbsolute(fromEnv) ? fromEnv : path.resolve(cwd, fromEnv);
  }
  return path.resolve(cwd, DEFAULT_COMPASS_CREDENTIAL_REL);
}

export function isWindowsDpapiAvailable(): boolean {
  return process.platform === "win32";
}

function runPowerShellFile(scriptPath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", scriptPath],
      { windowsHide: true },
    );
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d: Buffer) => {
      stdout += d.toString("utf8");
    });
    child.stderr.on("data", (d: Buffer) => {
      stderr += d.toString("utf8");
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(`DPAPI PowerShell failed (code ${code}): ${stderr.slice(0, 400)}`));
    });
  });
}

async function dpapiProtectBytes(plain: Buffer): Promise<Buffer> {
  const inB64 = plain.toString("base64");
  const script = path.join(tmpdir(), `cm-dpapi-protect-${randomUUID()}.ps1`);
  const inFile = path.join(tmpdir(), `cm-dpapi-in-${randomUUID()}.b64`);
  await fs.promises.writeFile(inFile, inB64, "utf8");
  const body = `
Add-Type -AssemblyName System.Security
$inB64 = [System.IO.File]::ReadAllText(${JSON.stringify(inFile)})
$plain = [Convert]::FromBase64String($inB64)
$prot = [System.Security.Cryptography.ProtectedData]::Protect(
  $plain, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser)
[Convert]::ToBase64String($prot)
`;
  await fs.promises.writeFile(script, body, "utf8");
  try {
    const outB64 = await runPowerShellFile(script);
    if (!outB64) throw new Error("DPAPI protect returned empty");
    return Buffer.from(outB64.replace(/\s+/g, ""), "base64");
  } finally {
    await fs.promises.unlink(script).catch(() => undefined);
    await fs.promises.unlink(inFile).catch(() => undefined);
  }
}

async function dpapiUnprotectBytes(enc: Buffer): Promise<Buffer> {
  const inB64 = enc.toString("base64");
  const script = path.join(tmpdir(), `cm-dpapi-unprotect-${randomUUID()}.ps1`);
  const inFile = path.join(tmpdir(), `cm-dpapi-in-${randomUUID()}.b64`);
  await fs.promises.writeFile(inFile, inB64, "utf8");
  const body = `
Add-Type -AssemblyName System.Security
$inB64 = [System.IO.File]::ReadAllText(${JSON.stringify(inFile)})
$prot = [Convert]::FromBase64String($inB64)
$plain = [System.Security.Cryptography.ProtectedData]::Unprotect(
  $prot, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser)
[Convert]::ToBase64String($plain)
`;
  await fs.promises.writeFile(script, body, "utf8");
  try {
    const outB64 = await runPowerShellFile(script);
    if (!outB64) throw new Error("DPAPI unprotect returned empty");
    return Buffer.from(outB64.replace(/\s+/g, ""), "base64");
  } finally {
    await fs.promises.unlink(script).catch(() => undefined);
    await fs.promises.unlink(inFile).catch(() => undefined);
  }
}

function assertBundle(raw: unknown): CompassCredentialBundle {
  if (!raw || typeof raw !== "object") throw new Error("compass credential: invalid JSON");
  const o = raw as Record<string, unknown>;
  if (o.schemaVersion !== COMPASS_CREDENTIAL_SCHEMA_VERSION) {
    throw new Error(`compass credential: unsupported schemaVersion ${String(o.schemaVersion)}`);
  }
  if (!Array.isArray(o.cookies)) throw new Error("compass credential: cookies required");
  return raw as CompassCredentialBundle;
}

/** Encrypt and write credential bundle. Overwrites target path. */
export async function saveCompassCredential(
  bundle: CompassCredentialBundle,
  targetPath = resolveCompassCredentialPath(),
): Promise<CompassCredentialAudit> {
  if (!isWindowsDpapiAvailable()) {
    throw new Error("Compass DPAPI credentials require Windows (win32)");
  }
  assertBundle(bundle);
  await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
  const protectedBytes = await dpapiProtectBytes(Buffer.from(JSON.stringify(bundle), "utf8"));
  const tmp = `${targetPath}.${randomUUID()}.tmp`;
  try {
    await fs.promises.writeFile(tmp, protectedBytes);
    await fs.promises.rename(tmp, targetPath);
  } finally {
    await fs.promises.unlink(tmp).catch(() => undefined);
  }
  return auditCompassCredential(targetPath, bundle);
}

/** Decrypt credential bundle into memory. Caller must not log the result. */
export async function loadCompassCredential(
  targetPath = resolveCompassCredentialPath(),
): Promise<CompassCredentialBundle> {
  if (!isWindowsDpapiAvailable()) {
    throw new Error("Compass DPAPI credentials require Windows (win32)");
  }
  if (!fs.existsSync(targetPath)) {
    throw new Error(`Compass credential file missing: ${path.basename(targetPath)}`);
  }
  const enc = await fs.promises.readFile(targetPath);
  const plain = await dpapiUnprotectBytes(enc);
  return assertBundle(JSON.parse(plain.toString("utf8")) as unknown);
}

export function auditCompassCredential(
  targetPath = resolveCompassCredentialPath(),
  bundle?: CompassCredentialBundle | null,
): CompassCredentialAudit {
  const present = fs.existsSync(targetPath);
  return {
    credentialPresent: present,
    pathBasename: path.basename(targetPath),
    schemaVersion: bundle?.schemaVersion ?? null,
    cookieCount: bundle ? bundle.cookies.length : null,
    source: bundle?.source ?? null,
    importedAt: bundle?.importedAt ?? null,
    platform: process.platform,
  };
}

export type PlaywrightStorageState = {
  cookies?: Array<{
    name: string;
    value: string;
    domain?: string;
    path?: string;
    expires?: number;
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: "Strict" | "Lax" | "None";
  }>;
};

/** Import Playwright storage-state into an encrypted Compass credential file. */
export async function importCompassCredentialFromStorageState(opts?: {
  storageStatePath?: string;
  credentialPath?: string;
  baseUrl?: string;
}): Promise<CompassCredentialAudit> {
  const storagePath = opts?.storageStatePath ?? appConfig.storageStatePath;
  const raw = JSON.parse(await fs.promises.readFile(storagePath, "utf8")) as PlaywrightStorageState;
  const cookies = (raw.cookies ?? []).map((c) => ({
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path,
    expires: c.expires,
    httpOnly: c.httpOnly,
    secure: c.secure,
    sameSite: c.sameSite,
  }));
  if (!cookies.length) {
    throw new Error("storage-state has no cookies to import");
  }
  const bundle: CompassCredentialBundle = {
    schemaVersion: COMPASS_CREDENTIAL_SCHEMA_VERSION,
    importedAt: new Date().toISOString(),
    source: "storage-state",
    baseUrl: opts?.baseUrl ?? COMPASS_BASE_URL_DEFAULT,
    cookies,
  };
  return saveCompassCredential(bundle, opts?.credentialPath ?? resolveCompassCredentialPath());
}

/** Build Cookie header for fxg / compass hosts from bundle (in-memory only). */
export function cookieHeaderForHost(bundle: CompassCredentialBundle, host: string): string {
  const hostNorm = host.replace(/^www\./, "");
  const parts: string[] = [];
  for (const c of bundle.cookies) {
    const d = (c.domain ?? "").replace(/^\./, "");
    if (!d || hostNorm === d || hostNorm.endsWith(`.${d}`) || d.endsWith(hostNorm)) {
      parts.push(`${c.name}=${c.value}`);
    }
  }
  return parts.join("; ");
}

export function redactCredentialForLogs(audit: CompassCredentialAudit): Record<string, unknown> {
  return { ...audit };
}
