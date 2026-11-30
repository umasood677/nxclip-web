import {
  canonicalLayerPosition,
  positionCanonicalLayer,
} from "../../lib/clipTypography/canonicalPosition";
import { captionGrabOffset, applyCaptionGrabOffset } from "./captionDrag";
import { useEffect, useMemo, useRef, useState } from "react";
import { CanonicalCaptionPreview } from "./CanonicalCaptionPreview";
import { editorTypography } from "../../lib/clipTypography/editorTypography";
import type { CanonicalTypographyLayout } from "../../lib/clipTypography/layoutContract";
import { cn } from "../../lib/utils";
// Note: editorTypography must be memoized on `raw` — validateTypographyLayout returns a
// new object every call, which would re-paint the canvas on every video timeupdate.

type PositionPatch = { positionX: number; verticalAnchor: number };

export type TypographyHitLayer = {
  id: string;
  positionX: number;
  verticalAnchor: number;
  startMs: number;
  endMs: number;
  /** Plan font size in layout pixels (e.g. 56 on 1080x1920). */
  fontSize?: number;
  /** Approximate line count for hit height. */
  lineCount?: number;
  text?: string;
};

type LiveDrag = PositionPatch & { layerId: string };

/** Shift a plan layer's glyph boxes to a new normalized anchor (sync, no remasure). */
function planWithLivePosition(
  plan: CanonicalTypographyLayout,
  live: LiveDrag,
  safeInset = 0.08,
): CanonicalTypographyLayout {
  return positionCanonicalLayer(plan, live.layerId, live, safeInset);
}

/** Both editor stages share the same activation/locked/final-render gates. */
export function ClipTypographyOverlay({
  raw,
  timeMs,
  locked,
  finalRender = false,
  enabled,
  aspect = 9 / 16,
  safeInset = 0.08,
  interactive = false,
  layers = [],
  activeLayerId,
  onSelectLayer,
  onPositionChange,
}: {
  raw: unknown;
  timeMs: number;
  locked: boolean;
  finalRender?: boolean;
  enabled?: boolean;
  aspect?: number;
  safeInset?: number;
  /** When true, visible text layers are clickable/draggable on the clip. */
  interactive?: boolean;
  layers?: TypographyHitLayer[];
  activeLayerId?: string;
  onSelectLayer?: (layerId: string) => void;
  /** Drag commit for a specific layer (fired on pointer up — not every move). */
  onPositionChange?: (layerId: string, patch: PositionPatch) => void;
}) {
  // Stabilize plan identity across parent re-renders (playhead / volume / etc.).
  const state = useMemo(() => editorTypography(raw, enabled), [raw, enabled]);
  const draggingRef = useRef(false);
  const grabRef = useRef({
    positionX: 0,
    verticalAnchor: 0,
    clientX: 0,
    clientY: 0,
  });
  const dragLayerIdRef = useRef<string | null>(null);
  const liveDragRef = useRef<LiveDrag | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [liveDrag, setLiveDrag] = useState<LiveDrag | null>(null);
  useEffect(() => {
    if (!draggingRef.current) setLiveDrag(null);
  }, [state.plan]);

  const displayPlan = useMemo(() => {
    if (!state.plan) return null;
    if (!liveDrag) return state.plan;
    return planWithLivePosition(state.plan, liveDrag, safeInset);
  }, [state.plan, liveDrag, safeInset]);

  if (!state.active || locked || finalRender) return null;
  if (state.invalid) {
    return (
      <div
        role="alert"
        className="absolute bottom-2 text-xs pointer-events-none"
      >
        Saved typography layout is invalid. Export requires repair.
      </div>
    );
  }
  if (!state.plan || !displayPlan) return null;

  const plan = displayPlan;
  const planW = Math.max(1, plan.width);
  const planH = Math.max(1, plan.height);

  const pointerToPatch = (
    clientX: number,
    clientY: number,
  ): PositionPatch | null => {
    const stage = stageRef.current;
    if (!stage) return null;
    const rect = stage.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return null;
    const inset = Math.min(0.2, Math.max(0.05, safeInset));
    const top = Math.round(planH * inset) / planH,
      bottom = Math.round(planH * (1 - inset)) / planH;
    return {
      positionX: (clientX - rect.left) / rect.width,
      verticalAnchor:
        ((clientY - rect.top) / rect.height - top) / (bottom - top),
    };
  };

  const visibleLayers = layers.filter(
    (l) => timeMs >= l.startMs && timeMs < l.endMs,
  );

  return (
    <div ref={stageRef} className="absolute inset-0 z-20 pointer-events-none">
      <CanonicalCaptionPreview
        plan={plan}
        timeMs={timeMs}
        enabled={true}
        aspect={aspect}
      />
      {interactive && onPositionChange
        ? visibleLayers.map((layer) => {
            const active = layer.id === activeLayerId;
            const planLayer = plan.layers.find((pl) => pl.id === layer.id);
            const fontSize = Math.max(
              16,
              planLayer?.fontSize ?? layer.fontSize ?? 56,
            );
            const padX = Math.max(
              6,
              fontSize * 0.18 +
                (planLayer?.outline ?? 0) +
                (planLayer?.shadow ?? 0) * 0.35,
            );
            const padY = Math.max(
              4,
              fontSize * 0.22 + (planLayer?.outline ?? 0),
            );

            const live =
              liveDrag?.layerId === layer.id
                ? liveDrag
                : {
                    positionX: layer.positionX,
                    verticalAnchor: layer.verticalAnchor,
                  };

            let leftPct: number;
            let topPct: number;
            let widthPct: number;
            let heightPct: number;

            if (planLayer?.lines?.length) {
              // Hug the measured glyph boxes from the same plan the canvas draws.
              const minX = Math.min(...planLayer.lines.map((ln) => ln.x));
              const maxX = Math.max(
                ...planLayer.lines.map((ln) => ln.x + ln.width),
              );
              const minBase = Math.min(
                ...planLayer.lines.map((ln) => ln.baseline),
              );
              const maxBase = Math.max(
                ...planLayer.lines.map((ln) => ln.baseline),
              );
              const ascent = fontSize * 0.82;
              const descent = fontSize * 0.22;
              const boxLeft = Math.max(0, minX - padX);
              const boxRight = Math.min(planW, maxX + padX);
              const boxTop = Math.max(0, minBase - ascent - padY);
              const boxBottom = Math.min(planH, maxBase + descent + padY);
              leftPct = (boxLeft / planW) * 100;
              topPct = (boxTop / planH) * 100;
              widthPct = Math.max(4, ((boxRight - boxLeft) / planW) * 100);
              heightPct = Math.max(3, ((boxBottom - boxTop) / planH) * 100);
            } else {
              // Empty / not-yet-built layer: compact target at the draft anchor.
              const lines = Math.max(1, layer.lineCount ?? 1);
              heightPct = Math.min(
                18,
                ((fontSize * lines * 1.2) / planH) * 100,
              );
              widthPct = 36;
              leftPct = live.positionX * 100 - widthPct / 2;
              topPct = live.verticalAnchor * 100 - heightPct;
            }

            return (
              <div
                key={layer.id}
                data-editor-selection
                role="button"
                tabIndex={0}
                aria-label={
                  active
                    ? "Drag caption on clip"
                    : "Select and drag caption layer"
                }
                aria-pressed={active}
                className={cn(
                  "absolute z-30 pointer-events-auto",
                  "cursor-grab active:cursor-grabbing select-none touch-none rounded-md",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                  active
                    ? "ring-1 ring-primary/55 bg-primary/10"
                    : "hover:ring-1 hover:ring-white/35",
                )}
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: `${widthPct}%`,
                  height: `${heightPct}%`,
                  minHeight: "1.1rem",
                }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onSelectLayer?.(layer.id);
                  draggingRef.current = true;
                  dragLayerIdRef.current = layer.id;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const pointer = pointerToPatch(e.clientX, e.clientY);
                  const anchor =
                    canonicalLayerPosition(state.plan!, layer.id, safeInset) ??
                    layer;
                  const offset = captionGrabOffset(
                    { x: anchor.positionX, y: anchor.verticalAnchor },
                    {
                      x: pointer?.positionX ?? layer.positionX,
                      y: pointer?.verticalAnchor ?? layer.verticalAnchor,
                    },
                  );
                  grabRef.current = {
                    positionX: offset.x,
                    verticalAnchor: offset.y,
                    clientX: e.clientX,
                    clientY: e.clientY,
                  };
                  liveDragRef.current = null;
                }}
                onPointerMove={(e) => {
                  if (
                    !draggingRef.current ||
                    dragLayerIdRef.current !== layer.id
                  )
                    return;
                  e.preventDefault();
                  const patch = pointerToPatch(e.clientX, e.clientY);
                  if (!patch) return;
                  if (
                    Math.hypot(
                      e.clientX - grabRef.current.clientX,
                      e.clientY - grabRef.current.clientY,
                    ) < 3 &&
                    !liveDragRef.current
                  )
                    return;
                  const point = applyCaptionGrabOffset(
                    { x: patch.positionX, y: patch.verticalAnchor },
                    {
                      x: grabRef.current.positionX,
                      y: grabRef.current.verticalAnchor,
                    },
                  );
                  const next = {
                    layerId: layer.id,
                    positionX: point.x,
                    verticalAnchor: point.y,
                  };
                  liveDragRef.current = next;
                  setLiveDrag(next);
                }}
                onPointerUp={(e) => {
                  const committed = liveDragRef.current;
                  draggingRef.current = false;
                  dragLayerIdRef.current = null;
                  liveDragRef.current = null;
                  if (!committed) setLiveDrag(null);
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  if (committed && committed.layerId === layer.id) {
                    onPositionChange(layer.id, {
                      positionX: committed.positionX,
                      verticalAnchor: committed.verticalAnchor,
                    });
                  }
                }}
                onPointerCancel={() => {
                  draggingRef.current = false;
                  dragLayerIdRef.current = null;
                  liveDragRef.current = null;
                  setLiveDrag(null);
                }}
              />
            );
          })
        : null}
    </div>
  );
}
