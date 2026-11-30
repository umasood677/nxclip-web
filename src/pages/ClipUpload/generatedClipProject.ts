export interface GeneratedClipSource {
  id: string;
  storageKey?: string;
  status: string;
  renderStatus?: string;
  aspectRatio?: string;
  clipEditSpec?: { aspect?: string; animate?: { mode?: string } };
}
export interface GeneratedClipImport {
  requestId: string;
  sourceContentIds: string[];
  aspect: "9:16" | "16:9" | "1:1";
}
/** The saved clip identity is a stable import intent in the existing project
 * namespace. Refresh/retry reopens the same derivative, never another paid job. */
export async function openGeneratedEditingProject<T extends { id: string }>(
  source: GeneratedClipSource,
  create: (request: GeneratedClipImport) => Promise<T>,
): Promise<T> {
  if (
    !source.storageKey ||
    ["processing", "generation_failed", "failed", "deleted"].includes(
      source.status,
    ) ||
    ["queued", "processing", "failed"].includes(source.renderStatus ?? "")
  )
    throw new Error(
      "Wait for the saved animation to finish before opening its editing project.",
    );
  const aspect = source.clipEditSpec?.aspect || source.aspectRatio;
  if (aspect !== "9:16" && aspect !== "16:9" && aspect !== "1:1")
    throw new Error("This animation format needs its original editor.");
  return create({
    requestId: source.id,
    sourceContentIds: [source.id],
    aspect,
  });
}
