import type { CanonicalTypographyLayout } from "./layoutContract";
export type CanonicalPosition = { positionX: number; verticalAnchor: number };
export function canonicalLayerPosition(
  plan: CanonicalTypographyLayout,
  id: string,
  safeInset = 0.08,
): CanonicalPosition | null {
  const layer = plan.layers.find((item) => item.id === id);
  if (!layer?.lines.length) return null;
  const inset = Math.min(0.2, Math.max(0.05, safeInset)),
    top = Math.round(plan.height * inset),
    height = Math.max(1, Math.round(plan.height * (1 - inset)) - top);
  const left = Math.min(...layer.lines.map((line) => line.x)),
    right = Math.max(...layer.lines.map((line) => line.x + line.width));
  return {
    positionX: (left + right) / 2 / plan.width,
    verticalAnchor: (layer.lines[0].baseline - top) / height,
  };
}
/** Translate measured glyphs without rewrapping or changing copy, size, timing or other layers. */
export function positionCanonicalLayer(
  plan: CanonicalTypographyLayout,
  id: string,
  position: CanonicalPosition,
  safeInset = 0.08,
): CanonicalTypographyLayout {
  const layer = plan.layers.find((item) => item.id === id);
  if (!layer?.lines.length) return plan;
  const inset = Math.min(0.2, Math.max(0.05, safeInset)),
    left = Math.min(...layer.lines.map((line) => line.x)),
    right = Math.max(...layer.lines.map((line) => line.x + line.width));
  const margin = Math.min(Math.round(plan.width * inset),Math.max(0,(plan.width-(right-left))/2)),
    top = Math.round(plan.height * inset),
    bottom = Math.round(plan.height * (1 - inset)),
    height = Math.max(1, bottom - top);
  const anchorX = Math.min(1, Math.max(0, position.positionX)),
    anchorY = Math.min(1, Math.max(0, position.verticalAnchor));
  const wantedDx = Math.round(anchorX * plan.width - (left + right) / 2);
  const dx = Math.min(
    plan.width - margin - right,
    Math.max(margin - left, wantedDx),
  );
  const baseline = layer.lines[0].baseline,
    last = Math.max(...layer.lines.map((line) => line.baseline));
  const minBaseline = Math.max(0,Math.min(top + (layer.fontSize || 16),plan.height-4-(last-baseline))),
    maxBaseline = Math.max(minBaseline, bottom - 4 - (last - baseline));
  const dy =
    Math.min(
      maxBaseline,
      Math.max(minBaseline, Math.round(top + height * anchorY)),
    ) - baseline;
  if (!dx && !dy) return plan;
  return {
    ...plan,
    layers: plan.layers.map((item) =>
      item.id !== id
        ? item
        : {
            ...item,
            lines: item.lines.map((line) => ({
              ...line,
              x: line.x + dx,
              baseline: line.baseline + dy,
            })),
          },
    ),
  };
}
