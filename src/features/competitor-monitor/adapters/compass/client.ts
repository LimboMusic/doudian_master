/**
 * HTTP client for Compass using in-memory decrypted credentials.
 * Does not log Cookie / CSRF / Authorization values.
 */
import {
  type CompassCredentialBundle,
  cookieHeaderForHost,
} from "./credentials.js";
import {
  COMPASS_BASE_URL_DEFAULT,
  DEFAULT_COMPASS_ENDPOINT_CONTRACT,
  type CompassEndpointContract,
  type CompassWindowKey,
} from "./contract.js";

export type CompassHttpResult = {
  ok: boolean;
  status: number;
  url: string;
  contentType: string;
  bodyText: string;
  json: unknown | null;
  looksLikeLogin: boolean;
  authFailure: boolean;
};

function hostFromBase(baseUrl: string): string {
  try {
    return new URL(baseUrl).host;
  } catch {
    return "fxg.jinritemai.com";
  }
}

export function looksLikeLoginPage(status: number, body: string, finalUrl: string): boolean {
  if (status === 401 || status === 403) return true;
  const u = finalUrl.toLowerCase();
  if (u.includes("login") || u.includes("passport") || u.includes("sso")) return true;
  const head = body.slice(0, 4000).toLowerCase();
  return (
    head.includes("请登录") ||
    (head.includes("login") && head.includes("password")) ||
    head.includes("passport") ||
    head.includes('"code":30001') ||
    head.includes('"code":401') ||
    head.includes("未登录")
  );
}

export function businessAuthFailed(json: unknown): boolean {
  if (!json || typeof json !== "object") return false;
  const o = json as Record<string, unknown>;
  const code = o.code ?? o.err_no ?? o.errno ?? o.st;
  if (code === 401 || code === 403 || code === 30001 || code === "401" || code === "403") {
    return true;
  }
  const msg = String(o.msg ?? o.message ?? o.error ?? "").toLowerCase();
  return msg.includes("login") || msg.includes("登录") || msg.includes("auth") || msg.includes("未登录");
}

export async function compassFetch(
  bundle: CompassCredentialBundle,
  input: {
    pathOrUrl: string;
    method?: string;
    query?: Record<string, string | number | undefined>;
    headers?: Record<string, string>;
  },
): Promise<CompassHttpResult> {
  const base = bundle.baseUrl || COMPASS_BASE_URL_DEFAULT;
  const url = new URL(input.pathOrUrl.startsWith("http") ? input.pathOrUrl : `${base}${input.pathOrUrl}`);
  if (input.query) {
    for (const [k, v] of Object.entries(input.query)) {
      if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
    }
  }
  const host = hostFromBase(base);
  const cookie = cookieHeaderForHost(bundle, host);
  const headers: Record<string, string> = {
    Accept: "application/json, text/plain, */*",
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    ...(bundle.headers ?? {}),
    ...(input.headers ?? {}),
  };
  if (cookie) headers.Cookie = cookie;
  if (bundle.csrfToken && !headers["x-secsdk-csrf-token"] && !headers["x-csrf-token"]) {
    headers["x-csrf-token"] = bundle.csrfToken;
  }

  const res = await fetch(url.toString(), {
    method: input.method ?? "GET",
    headers,
    redirect: "follow",
  });
  const bodyText = await res.text();
  let json: unknown | null = null;
  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("json") || bodyText.trim().startsWith("{") || bodyText.trim().startsWith("[")) {
    try {
      json = JSON.parse(bodyText) as unknown;
    } catch {
      json = null;
    }
  }
  const login = looksLikeLoginPage(res.status, bodyText, res.url);
  const authFailure = login || businessAuthFailed(json);
  return {
    ok: res.ok && !authFailure,
    status: res.status,
    url: res.url,
    contentType,
    bodyText,
    json,
    looksLikeLogin: login,
    authFailure,
  };
}

/** Map window to common Compass query values (probe may refine). */
export function windowQueryParams(window: CompassWindowKey): Record<string, string> {
  const map: Record<CompassWindowKey, string> = {
    "1d": "1",
    "7d": "7",
    "30d": "30",
  };
  const day = map[window];
  return {
    date_type: day,
    dateType: day,
    period: day,
    day_type: day,
  };
}

export function matchContractUrl(
  url: string,
  contract: CompassEndpointContract,
  kind: "productRank" | "searchTerms" | "ownShop",
): boolean {
  const needles =
    kind === "productRank"
      ? contract.productRankUrlIncludes
      : kind === "searchTerms"
        ? contract.searchTermsUrlIncludes
        : contract.ownShopUrlIncludes;
  const lower = url.toLowerCase();
  return needles.some((n) => lower.includes(n.toLowerCase()));
}

export function loadContract(overrides?: Partial<CompassEndpointContract>): CompassEndpointContract {
  return { ...DEFAULT_COMPASS_ENDPOINT_CONTRACT, ...overrides };
}
