import {clipOutputDimensions,isClipOutputAspect} from '@/lib/storyCore/contracts/clip-video';
import {positionCanonicalLayer} from "./canonicalPosition";
import { prepareCanonicalLayout, PARITY_FONT_PACKAGE, type CanonicalTypographyLayout } from './canonicalLayout';
import { CLIP_TEXT_FACE_DEFAULT as CANONICAL_FACE_DEFAULT, type CanonicalFaceId } from './canonicalFaces';

/** One caption layer on the clip (style + placement + time range). */
export type CanonicalLayerDraft = {
  id: string;
  faceId: CanonicalFaceId;
  text: string;
  fontSize: number;
  fill: string;
  outline: number;
  shadow: number;
  /** Stroke / outline color (#RRGGBB). */
  outlineColor: string;
  /** Drop-shadow color (#RRGGBB). */
  shadowColor: string;
  align: 'left' | 'center' | 'right';
  lineHeightRatio: number;
  letterSpacing: number;
  positionX: number;
  verticalAnchor: number;
  /** Inclusive start within the polished clip (ms from clip start). */
  startMs: number;
  /** Exclusive end within the polished clip (ms from clip start). */
  endMs: number;
};

/** Multi-layer Smart Typography composition. */
export type CanonicalCompositionDraft = {
  safeInset: number;
  layers: CanonicalLayerDraft[];
  activeLayerId: string;
};

/** @deprecated Prefer CanonicalLayerDraft — kept for gradual call-site migration. */
export type CanonicalAuthoringDraft = CanonicalLayerDraft & { safeInset?: number };

/** Percentage controls scale new captions to the composition, never rewrite saved sizes. */
export const FONT_SIZE_PCT_MIN = 2;
export const FONT_SIZE_PCT_MAX = 24;
export const FONT_SIZE_PCT_DEFAULT = 8;
export function fontSizePctFromPx(px: number, canvasHeight: number): number {
  return Math.round(Math.min(FONT_SIZE_PCT_MAX, Math.max(FONT_SIZE_PCT_MIN,
    px / Math.max(1, canvasHeight) * 100)) * 10) / 10;
}
export function fontSizePxFromPct(pct: number, canvasHeight: number): number {
  return Math.min(512, Math.max(8, Math.round(Math.max(1, canvasHeight) *
    Math.min(FONT_SIZE_PCT_MAX, Math.max(FONT_SIZE_PCT_MIN, pct)) / 100)));
}

export const DEFAULT_LAYER_DRAFT: Omit<CanonicalLayerDraft, 'id' | 'startMs' | 'endMs'> = {
  faceId: CANONICAL_FACE_DEFAULT,
  text: '',
  fontSize: 56,
  fill: '#FFFFFF',
  outline: 2,
  shadow: 4,
  outlineColor: '#000000',
  shadowColor: '#000000',
  align: 'center',
  lineHeightRatio: 1.25,
  letterSpacing: 0,
  positionX: 0.5,
  /** Lower third — clears the centered play affordance on the preview. */
  verticalAnchor: 0.82,
};

export const DEFAULT_CANONICAL_DRAFT: CanonicalAuthoringDraft = {
  ...DEFAULT_LAYER_DRAFT,
  id: 'caption',
  startMs: 0,
  endMs: 5000,
  safeInset: 0.08,
};

export function aspectToPixelSize(aspect: string | undefined): { width: number; height: number } {
  return clipOutputDimensions(isClipOutputAspect(aspect)?aspect:'9:16');
}

function nextLayerId(existing: string[]): string {
  let n = existing.length + 1;
  let id = `caption-${n}`;
  while (existing.includes(id)) {
    n += 1;
    id = `caption-${n}`;
  }
  return id;
}

export function createLayerDraft(
  opts: {
    existingIds?: string[];
    durationMs: number;
    seed?: Partial<CanonicalLayerDraft>;
  },
): CanonicalLayerDraft {
  const durationMs = Math.max(34, Math.round(opts.durationMs));
  const startMs = Math.min(
    Math.max(0, Math.round(opts.seed?.startMs ?? 0)),
    Math.max(0, durationMs - 500),
  );
  const endMs = Math.min(
    durationMs,
    Math.max(startMs + 400, Math.round(opts.seed?.endMs ?? Math.min(durationMs, startMs + Math.min(3000, durationMs)))),
  );
  return {
    ...DEFAULT_LAYER_DRAFT,
    ...opts.seed,
    id: opts.seed?.id && /^[a-z0-9-]{1,64}$/.test(opts.seed.id)
      ? opts.seed.id
      : nextLayerId(opts.existingIds ?? []),
    startMs,
    endMs,
    faceId: (opts.seed?.faceId as CanonicalFaceId) || CANONICAL_FACE_DEFAULT,
  };
}

export function createDefaultComposition(durationMs: number, fallbackText = ''): CanonicalCompositionDraft {
  const layer = createLayerDraft({
    durationMs,
    existingIds: [],
    seed: { id: 'caption', text: fallbackText, startMs: 0, endMs: Math.max(1000, durationMs) },
  });
  return { safeInset: 0.08, layers: [layer], activeLayerId: layer.id };
}

/** Start with no caption layers — user adds the first layer explicitly. */
export function createEmptyComposition(): CanonicalCompositionDraft {
  return { safeInset: 0.08, layers: [], activeLayerId: '' };
}

export function getActiveLayer(draft: CanonicalCompositionDraft): CanonicalLayerDraft | null {
  if (!draft.layers.length) return null;
  return draft.layers.find((l) => l.id === draft.activeLayerId) ?? draft.layers[0]!;
}

export function draftFromPlan(
  plan: CanonicalTypographyLayout | undefined,
  fallbackText = '',
  durationMs = 5000,
): CanonicalCompositionDraft {
  if (!plan?.layers?.length) {
    return fallbackText.trim()
      ? createDefaultComposition(durationMs, fallbackText)
      : createEmptyComposition();
  }
  const faceOk = PARITY_FONT_PACKAGE.faces.some((f) => f.id === plan.faceId);
  const planFace = (faceOk ? plan.faceId : CANONICAL_FACE_DEFAULT) as CanonicalFaceId;
  const inset = 0.08;
  const contentTop = plan.height * inset;
  const contentBottom = plan.height * (1 - inset);
  const contentHeight = Math.max(1, contentBottom - contentTop);

  const layers = plan.layers.map((layer, index) => {
    const text = layer.lines.map((l) => l.text).join('\n');
    const verticalAnchor = Math.min(
      1,
      Math.max(0, (layer.lines[0]?.baseline ?? contentTop + contentHeight * 0.72) - contentTop) / contentHeight,
    );
    const xs = layer.lines.map((l) => l.x);
    const minX = xs.length ? Math.min(...xs) : plan.width * 0.5;
    const maxX = xs.length ? Math.max(...xs) : plan.width * 0.5;
    const positionX = Math.min(1, Math.max(0, (minX + maxX) / 2 / plan.width));
    return {
      ...DEFAULT_LAYER_DRAFT,
      id: /^[a-z0-9-]{1,64}$/.test(layer.id) ? layer.id : `caption-${index + 1}`,
      faceId: planFace,
      text: text || (index === 0 ? fallbackText : ''),
      fontSize: layer.fontSize,
      fill: layer.fill,
      outline: layer.outline,
      shadow: layer.shadow,
      outlineColor:
        typeof (layer as { outlineColor?: string }).outlineColor === 'string' &&
        /^#[0-9a-fA-F]{6}$/.test((layer as { outlineColor: string }).outlineColor)
          ? (layer as { outlineColor: string }).outlineColor
          : '#000000',
      shadowColor:
        typeof (layer as { shadowColor?: string }).shadowColor === 'string' &&
        /^#[0-9a-fA-F]{6}$/.test((layer as { shadowColor: string }).shadowColor)
          ? (layer as { shadowColor: string }).shadowColor
          : '#000000',
      align: layer.align,
      lineHeightRatio: layer.fontSize > 0 ? layer.lineHeight / layer.fontSize : 1.25,
      letterSpacing: layer.letterSpacing,
      positionX,
      verticalAnchor,
      startMs: Math.max(0, Math.round(layer.startMs)),
      endMs: Math.max(Math.round(layer.startMs) + 400, Math.round(layer.endMs)),
    } satisfies CanonicalLayerDraft;
  });

  return {
    safeInset: 0.08,
    layers,
    activeLayerId: layers[0]!.id,
  };
}

/** Build a validated layout. Plan faceId = first layer's face (v1 contract is single-face). */
export async function buildLayoutFromComposition(
  draft: CanonicalCompositionDraft,
  opts: { aspect?: string; durationMs: number },
): Promise<CanonicalTypographyLayout> {
  const durationMs = Math.max(34, Math.round(opts.durationMs));
  const { width, height } = aspectToPixelSize(opts.aspect);
  const inset = Math.min(0.2, Math.max(0.05, draft.safeInset));
  const insetPx = Math.round(width * inset);
  const maxWidth = Math.round(width * (1 - 2 * inset));
  const contentTop = Math.round(height * inset);
  const contentBottom = Math.round(height * (1 - inset));
  const contentHeight = Math.max(1, contentBottom - contentTop);

  const usable = draft.layers.filter((l) => l.text.trim().length > 0);
  if (!usable.length) {
    throw new Error('NO_TYPOGRAPHY_LAYERS');
  }
  const source = usable;
  // Plan-level faceId is the first visible layer (v1 primary identity); each layer also carries its own face.
  const primaryFace = source[0]?.faceId || CANONICAL_FACE_DEFAULT;

  const layers = source.map((layer, index) => {
    const text = layer.text.trim() || ' ';
    const fontSize = Math.min(512, Math.max(8, Math.round(layer.fontSize)));
    const lineHeight = Math.min(1024, Math.max(fontSize, Math.round(fontSize * layer.lineHeightRatio)));
    const anchorY = Math.min(1, Math.max(0, layer.verticalAnchor));
    const anchorX = Math.min(1, Math.max(0, layer.positionX));
    const firstBaseline = Math.min(
      contentBottom - 4,
      Math.max(contentTop + fontSize, Math.round(contentTop + contentHeight * anchorY)),
    );
    const preferredLeft = Math.round(width * anchorX - maxWidth / 2);
    const left = Math.min(width - insetPx - maxWidth, Math.max(insetPx, preferredLeft));
    const startMs = Math.min(durationMs - 1, Math.max(0, Math.round(layer.startMs)));
    const endMs = Math.min(durationMs, Math.max(startMs + 1, Math.round(layer.endMs)));
    const id = /^[a-z0-9-]{1,64}$/.test(layer.id) ? layer.id : `caption-${index + 1}`;
    const outlineColor = /^#[0-9a-fA-F]{6}$/.test(layer.outlineColor || '')
      ? layer.outlineColor
      : '#000000';
    const shadowColor = /^#[0-9a-fA-F]{6}$/.test(layer.shadowColor || '')
      ? layer.shadowColor
      : '#000000';
    const faceId = layer.faceId || CANONICAL_FACE_DEFAULT;
    return {
      id,
      startMs,
      endMs,
      fontSize,
      lineHeight,
      letterSpacing: Math.min(32, Math.max(0, layer.letterSpacing)),
      align: layer.align,
      fill: /^#[0-9a-fA-F]{6}$/.test(layer.fill) ? layer.fill : '#FFFFFF',
      outline: Math.min(16, Math.max(0, layer.outline)),
      shadow: Math.min(32, Math.max(0, layer.shadow)),
      outlineColor,
      shadowColor,
      faceId,
      text,
      left,
      firstBaseline,
      maxWidth,
    };
  });

  const measured=await prepareCanonicalLayout({faceId:primaryFace,width,height,layers});
  return source.reduce((plan,layer)=>positionCanonicalLayer(plan,layer.id,layer,draft.safeInset),measured);
}

/** @deprecated Use buildLayoutFromComposition */
export async function buildLayoutFromDraft(
  draft: CanonicalAuthoringDraft,
  opts: { aspect?: string; startMs?: number; endMs?: number },
): Promise<CanonicalTypographyLayout> {
  const durationMs = Math.max(1000, opts.endMs ?? 5000);
  const composition: CanonicalCompositionDraft = {
    safeInset: draft.safeInset ?? 0.08,
    activeLayerId: draft.id || 'caption',
    layers: [
      {
        id: draft.id || 'caption',
        faceId: draft.faceId,
        text: draft.text,
        fontSize: draft.fontSize,
        fill: draft.fill,
        outline: draft.outline,
        shadow: draft.shadow,
        outlineColor: draft.outlineColor || '#000000',
        shadowColor: draft.shadowColor || '#000000',
        align: draft.align,
        lineHeightRatio: draft.lineHeightRatio,
        letterSpacing: draft.letterSpacing,
        positionX: draft.positionX,
        verticalAnchor: draft.verticalAnchor,
        startMs: opts.startMs ?? draft.startMs ?? 0,
        endMs: opts.endMs ?? draft.endMs ?? durationMs,
      },
    ],
  };
  return buildLayoutFromComposition(composition, { aspect: opts.aspect, durationMs });
}

export function compositionHasMixedFonts(draft: CanonicalCompositionDraft): boolean {
  const faces = new Set(draft.layers.map((l) => l.faceId));
  return faces.size > 1;
}
