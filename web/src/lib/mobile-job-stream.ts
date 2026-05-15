/** 与 `src/mobile/types.ts` 中 SSE 载荷对齐（前端独立类型，避免 Vite 直接编译 `src/`） */
export type MobileStepStatus = "pending" | "running" | "done" | "error";

export type MobileStepRow = {
  id: string;
  label: string;
  status: MobileStepStatus;
};

export type MobileProductRow = {
  title?: string;
  price?: string;
  detail?: string;
};

export type MobileSsePayload =
  | { type: "log"; text: string }
  | { type: "step"; steps: Record<string, MobileStepRow> }
  | { type: "frame"; pngBase64: string }
  | { type: "products"; items: MobileProductRow[] }
  | {
      type: "error";
      message: string;
      stack?: string;
      stepId?: string;
      screenshotRelPath?: string;
      screenshotPngBase64?: string;
      pageSourceRelPath?: string;
      listRegionRelPath?: string;
      elementPreview?: string;
      locationHint?: string;
    }
  | { type: "end"; ok: boolean };

/** 订阅 `/api/mobile/jobs/:jobId/stream` SSE */
export function subscribeMobileJobStream(
  jobId: string,
  handlers: {
    onPayload: (p: MobileSsePayload) => void;
    onOpen?: () => void;
  },
): () => void {
  const es = new EventSource(`/api/mobile/jobs/${encodeURIComponent(jobId)}/stream`);
  es.onopen = () => handlers.onOpen?.();
  es.onmessage = (ev) => {
    try {
      const p = JSON.parse(ev.data) as MobileSsePayload;
      handlers.onPayload(p);
      if (p.type === "end") {
        es.close();
      }
    } catch {
      /* ignore */
    }
  };
  es.onerror = () => {
    es.close();
  };
  return () => es.close();
}
