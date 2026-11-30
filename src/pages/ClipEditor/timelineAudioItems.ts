export interface TimelineAudioItem {
  id: string;
  type: string;
  label: string;
  startMs: number;
  endMs: number;
  enabled: boolean;
}
/** Read persisted EDL for the overview rail. Editing and authorization stay in
 * the existing Sound Design editor and worker contracts. */
export function timelineAudioItems(
  input: unknown,
  durationMs: number,
): TimelineAudioItem[] {
  if (!Array.isArray(input) || !Number.isFinite(durationMs) || durationMs <= 0)
    return [];
  return input.flatMap((raw, index) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
    const row = raw as Record<string, unknown>;
    if (
      typeof row.id !== "string" ||
      !["original", "voice", "foley", "ambience", "music"].includes(
        String(row.type),
      ) ||
      typeof row.startMs !== "number" ||
      !Number.isFinite(row.startMs)
    )
      return [];
    const endMs = row.endMs === undefined ? durationMs : row.endMs;
    if (
      typeof endMs !== "number" ||
      !Number.isFinite(endMs) ||
      row.startMs < 0 ||
      endMs <= row.startMs ||
      row.startMs >= durationMs
    )
      return [];
    const text =
      row.metadata && typeof row.metadata === "object"
        ? (row.metadata as Record<string, unknown>).text
        : undefined;
    const label =
      typeof text === "string" && text.trim()
        ? text
        : String(row.type === "foley" ? "Sound effect" : row.type);
    return [
      {
        id: `${row.id}-${index}`,
        type: String(row.type),
        label,
        startMs: row.startMs,
        endMs: Math.min(endMs, durationMs),
        enabled: row.enabled !== false,
      },
    ];
  });
}
