/** Shared evaluator; authoring models and saved graphs remain unchanged. */
import type { EvaluatedLayerState } from '@/lib/storyCore/contracts/motion-evaluate';
export { applyEasing, interpolateKeyframes, evaluateMotionGraph, evaluateMotionGraphAtFrame, frameIndexForCompositionTime } from '@/lib/storyCore/contracts/motion-evaluate';
export type { EvaluatedLayerState } from '@/lib/storyCore/contracts/motion-evaluate';
export type MotionPreviewStyle = {
  x: number;
  y: number;
  opacity: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  hidden: boolean;
};

export function evaluatedToPreviewStyles(
  evaluated: Map<string, EvaluatedLayerState>,
): Record<string, MotionPreviewStyle> {
  const styles: Record<string, MotionPreviewStyle> = {};
  for (const [id, s] of evaluated) {
    styles[id] = {
      x: s.x,
      y: s.y,
      opacity: s.opacity,
      rotation: s.rotation,
      scaleX: s.scaleX,
      scaleY: s.scaleY,
      hidden: !s.active || s.opacity <= 0,
    };
  }
  return styles;
}
