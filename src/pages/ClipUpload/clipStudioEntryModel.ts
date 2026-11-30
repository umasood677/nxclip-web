import {
  clipOutputDurationMs,
  normalizeClipVideoSettings,
} from "@/lib/storyCore/contracts/clip-video";
export type ClipCreationMode = "animate" | "footage" | "ai";
export function clipModeForPlan(
  day:
    | { contentType: string; title?: string; theme: string }
    | null
    | undefined,
): ClipCreationMode | null {
  if (
    !day ||
    !/(video|clip|reel|short|footage|animation|motion)/i.test(day.contentType)
  )
    return null;
  const brief = `${day.title ?? ""} ${day.theme}`;
  if (/(upload|raw footage|screen record|your footage|recorded)/i.test(brief))
    return "footage";
  if (/(animate|still image|image.to.video)/i.test(brief)) return "animate";
  return "ai";
}

export const clipStudioModes = [
  {
    id: "animate",
    title: "Animate Image",
    description: "Turn a still image into a moving video clip.",
    action: "Create Animation",
  },
  {
    id: "footage",
    title: "Edit Footage",
    description: "Edit, enhance and transform existing footage.",
    action: "Edit Video",
  },
  {
    id: "ai",
    title: "Create AI Clip",
    description: "Build a short clip with an image and a creative idea.",
    action: "Create AI Clip",
  },
] as const;

export function clipStudioV3Enabled(value: unknown): boolean {
  return value === "true";
}
export function clipProjectHref(item: {
  id: string;
  storageKey?: string;
  clipEditSpec?: { sourceContentId?: string; animate?: { mode?: string } };
}): string {
  if (item.clipEditSpec?.animate) {
    const query = new URLSearchParams({
      mode: item.clipEditSpec.animate.mode === "i2v" ? "ai" : "animate",
      clip: item.id,
    });
    if (item.clipEditSpec.sourceContentId)
      query.set("asset", item.clipEditSpec.sourceContentId);
    return `/create/clip?${query}`;
  }
  return `/create/clip/${item.id}/edit?step=trim&manual=1`;
}
export function clipCreationMode(
  value: string | null,
): ClipCreationMode | null {
  return value === "animate" || value === "footage" || value === "ai"
    ? value
    : null;
}
export function clipEntryMode(query: URLSearchParams): ClipCreationMode | null {
  return (
    clipCreationMode(query.get("mode")) ||
    (query.get("source") === "image-studio" && !!query.get("asset")
      ? "animate"
      : null)
  );
}
export function clipWorkspaceHref(
  mode: ClipCreationMode,
  asset?: string,
): string {
  const query = new URLSearchParams({ mode });
  if (asset) query.set("asset", asset);
  return `/create/clip?${query}`;
}
export function recentClipDuration(item: {
  clipEditSpec?: {
    inMs?: number;
    outMs?: number;
    extras?: Record<string, unknown>;
  };
}): string | null {
  const { inMs = 0, outMs } = item.clipEditSpec ?? {};
  if (typeof outMs !== "number" || outMs <= inMs) return null;
  let seconds: number;
  try {
    seconds = Math.ceil(
      clipOutputDurationMs(
        inMs,
        outMs,
        normalizeClipVideoSettings(item.clipEditSpec?.extras?.editorVideo)
          ?.speed ?? 1,
      ) / 1000,
    );
  } catch {
    return null;
  }
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
export function clipProjectStatus(item: {
  status: string;
  renderStatus?: string;
  clipExportReady?: boolean;
  clipEditSpec?: { extras?: Record<string, unknown> };
}): {
  label: string;
  tone: "neutral" | "processing" | "ready" | "warning" | "error";
} {
  if (item.status === "deleted") return { label: "Deleted", tone: "neutral" };
  if (
    item.status === "processing" ||
    ["queued", "processing"].includes(item.renderStatus ?? "")
  )
    return { label: "Processing", tone: "processing" };
  if (
    ["generation_failed", "failed"].includes(item.status) ||
    item.renderStatus === "failed"
  ) {
    const retained =
      item.clipEditSpec?.extras?.videoExecution ||
      item.clipEditSpec?.extras?.stillExecution;
    return retained
      ? { label: "Recovery required", tone: "warning" }
      : { label: "Failed", tone: "error" };
  }
  if (item.clipExportReady) return { label: "Ready", tone: "ready" };
  if (item.status === "published") return { label: "Published", tone: "ready" };
  return { label: "Draft", tone: "warning" };
}
