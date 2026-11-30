export type CaptionPoint = { x: number; y: number };
export function captionGrabOffset(
  anchor: CaptionPoint,
  pointer: CaptionPoint,
): CaptionPoint {
  return { x: anchor.x - pointer.x, y: anchor.y - pointer.y };
}
export function applyCaptionGrabOffset(
  pointer: CaptionPoint,
  offset: CaptionPoint,
  min = 0,
  max = 1,
): CaptionPoint {
  return {
    x: Math.min(max, Math.max(min, pointer.x + offset.x)),
    y: Math.min(max, Math.max(min, pointer.y + offset.y)),
  };
}
