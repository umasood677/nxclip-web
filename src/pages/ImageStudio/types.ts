import type { ImageComposition, ImagePromptContext } from "./lib/imagePromptContext";

export interface GenerationHistoryItem {
  promptContext?: ImagePromptContext;
  id?: string;
  url: string;
  title?: string;
  /** Latest prompt (refine if refined, else base) — kept for reuse / filters. */
  prompt: string;
  /** Original generation prompt; frozen across refine. */
  basePrompt?: string;
  /** Most recent refine instruction; undefined until refined. */
  refinePrompt?: string;
  style?: string;
  type?: string;
  status?: string;
  aspectRatio?: string;
  watermarked?: boolean;
  storageKey?: string;
  /** Used to remount thumbs when regenerate keeps the same /content/{id}/media path. */
  mediaRevision?: string;
  captions?: string[];
  hashtagSets?: string[][];
  memeSpec?: {
    mode?: "ai" | "template" | "hybrid";
    templateId?: string;
    texts?: Array<{ slot: string; text: string }>;
  };
  imageEditSpec?: {
    layers?: ImageEditTextLayer[];
    lastOp?: string;
    baseAvailable?: boolean;
    meteredEditTimestamps?: string[];
  };
  timestamp: number;
  /** Saved last activity time; creation time remains separate for usage calculations. */
  updatedAt?: number;
}

export type ImageStudioAspectRatio = "1:1" | "16:9" | "9:16" | "4:5";
export type ImageStudioStyle = "cinematic" | "meme" | "pixel_art" | "cartoon" | "realistic";

/** Local upload chip shown in the References row (ordered left → right). */
export interface ReferenceUploadItem {
  localId: string;
  /** Server asset/content id once upload finishes. */
  id?: string;
  name: string;
  previewUrl: string;
  status: "uploading" | "ready" | "error";
}

/** Unified chip for ordered Image 1…N display (uploads + library picks). */
export interface OrderedReferenceChip {
  key: string;
  label: string;
  previewUrl: string;
  status: "uploading" | "ready" | "error";
  source: "upload" | "library";
  /** Remove upload by localId, or toggle off library by content id. */
  removeId: string;
}

export interface GeneratePanelProps {
  composition?: ImageComposition;
  setComposition?: (value: ImageComposition) => void;
  refinementInstruction?: string;
  setRefinementInstruction?: (value: string) => void;
  promptContext?: ImagePromptContext;
  onApplyEnhancement?: (value: string) => void;
  appliedEnhancement?: string;
  mode: "image" | "meme";
  setMode: (mode: "image" | "meme") => void;
  memeMode: "ai" | "template" | "hybrid";
  setMemeMode: (mode: "ai" | "template" | "hybrid") => void;
  prompt: string;
  setPrompt: (prompt: string) => void;
  title: string;
  setTitle: (title: string) => void;
  isGeneratingTitle: boolean;
  handleGenerateTitle: () => void;
  style: string;
  setStyle: (style: string) => void;
  aspectRatio: string;
  setAspectRatio: (ratio: string) => void;
  isGenerating: boolean;
  handleGenerate: () => void;
  activeSuggestions: string[];
  refreshSuggestions: () => void;
  STYLE_PRESETS: { id: string; label: string; thumbnail?: string }[];
  handleSuggestionClick: (suggestion: string) => void;
  generationsLeft: number | null;
  /** Free plan daily cap; null means unlimited / Pro. */
  dailyGenerationLimit?: number | null;
  setIsQuickEditOpen: (open: boolean) => void;
  topText: string;
  setTopText: (text: string) => void;
  bottomText: string;
  setBottomText: (text: string) => void;
  memeTemplates: import("../../services/apiClient").MemeTemplateDto[];
  selectedTemplateId: string | null;
  setSelectedTemplateId: (id: string | null) => void;
  slotTexts: Record<string, string>;
  setSlotText: (slotId: string, value: string) => void;
  isSuggestingMemeCopy?: boolean;
  onSuggestMemeCopy?: (opts?: { slotId?: string }) => void;
  memeRecommendations?: import("../../services/apiClient").RecommendMemeResponseDto | null;
  isRecommendingMemes?: boolean;
  onRecommendMemes?: () => void;
  onChooseMemeRecommendation?: (
    templateId: string,
    slots: Record<string, string>,
  ) => void;
  hasActiveWeekPlan?: boolean;
  onOpenWeekPlan?: () => void;
  memeBrandName?: string;
  setMemeBrandName?: (value: string) => void;
  memeVoiceIds?: import("./lib/memeVoice").MemeVoiceId[];
  setMemeVoiceIds?: (value: import("./lib/memeVoice").MemeVoiceId[]) => void;
  memeCustomVoice?: string;
  setMemeCustomVoice?: (value: string) => void;
  memeHumorIntensity?: number;
  setMemeHumorIntensity?: (value: number) => void;
  lighting: string;
  setLighting: (l: string) => void;
  negativePrompt: string;
  setNegativePrompt: (p: string) => void;
  caption: string;
  setCaption: (c: string) => void;
  isGeneratingCaption: boolean;
  handleGenerateCaption: () => void;
  resultImage: string | null;
  captionSuggestions: string[];
  history: GenerationHistoryItem[];
  /** Library assets for reference picking (includes uploads + generations). */
  libraryImages: GenerationHistoryItem[];
  handleReuseGeneration: (item: GenerationHistoryItem) => void;
  setIsConfirmClearOpen: (open: boolean) => void;
  referenceContentIds: string[];
  toggleReferenceContent: (id: string) => void;
  referenceUploads: ReferenceUploadItem[];
  orderedReferenceChips: OrderedReferenceChip[];
  onUploadReference: (file: File) => Promise<void>;
  onRemoveReferenceUpload: (localId: string) => void;
  onClearReferences: () => void;
  isUploadingReference: boolean;
  maxReferences: number;
  /** Shown next to the counter, e.g. "Free plan". */
  referencePlanHint?: string;
  /** When true, Generate creates a new image instead of refining the current draft. */
  willCreateNewImage: boolean;
  /** Detach current draft and clear options so Generate creates a brand-new asset. */
  onStartFreshDraft?: () => void;
  onScrollToHistory?: () => void;
  /** Opens the canvas library browser for picking references. */
  libraryPickerOpen?: boolean;
  onLibraryPickerOpenChange?: (open: boolean) => void;
  className?: string;
}

export interface ScrollableSuggestionsProps {
  items: string[];
  onSelect: (s: string) => void;
  selectedValue?: string;
  truncateLimit?: number;
}

export interface CanvasPanelProps {
  resultImage: string | null;
  isGenerating: boolean;
  error: string | null;
  handleGenerate: () => void;
  handleRetry?: () => void;
  canRetry?: boolean;
  handleDownload: (url: string) => void;
  variations: string[];
  setResultImage: (url: string) => void;
  brightness: number;
  setBrightness: (val: number) => void;
  contrast: number;
  setContrast: (val: number) => void;
  saturation: number;
  setSaturation: (val: number) => void;
  aspectRatio: string;
  onPublishClick?: () => void;
  onAnimateAsClipClick?: () => void;
  isAnimatingAsClip?: boolean;
  /** When false, Animate is disabled (e.g. no draft / published without continue path). */
  canAnimateAsClip?: boolean;
  animateCtaLabel?: string;
  isPublishing?: boolean;
  isPublished?: boolean;
  watermarked?: boolean;
  contentStatus?: string | null;
  mode?: "image" | "meme";
  memeMode?: "ai" | "template" | "hybrid";
  /** Selected template (template/hybrid meme modes) so canvas can preview its layout. */
  memeTemplate?: import("../../services/apiClient").MemeTemplateDto | null;
  slotTexts?: Record<string, string>;
  /** Live editor text (next refine / new generate). */
  prompt?: string;
  /** Frozen original prompt for the active draft. */
  basePrompt?: string;
  /** Last refine instruction for the active draft. */
  refinePrompt?: string;
  /** Matches left-panel primary action so canvas footer is not a second conflicting verb. */
  willCreateNewImage?: boolean;
  onStartFreshDraft?: () => void;
  /** Free daily image generations remaining (null = unknown / unlimited plan UI). */
  generationsLeft?: number | null;
  dailyGenerationLimit?: number;
  /** False until AuthenticatedImage fires onLoad — gates captions/hashtags. */
  previewReady?: boolean;
  onPreviewReady?: () => void;
  /** When true, canvas shows library browser for reference picking. */
  libraryPickerOpen?: boolean;
  onLibraryPickerOpenChange?: (open: boolean) => void;
  libraryImages?: GenerationHistoryItem[];
  referenceContentIds?: string[];
  toggleReferenceContent?: (id: string) => void;
  maxReferences?: number;
  /** Selected ref chips (left panel + selection badges in picker). */
  orderedReferenceChips?: OrderedReferenceChip[];
  captionSuggestions?: string[];
  selectedCaption?: string;
  generatedHashtags?: string[][];
  selectedHashtags?: string[];
  onSelectCaption?: (caption: string) => void;
  onSelectHashtagSet?: (tags: string[]) => void;
  /** Canvas week-plan workspace (Director opt-in). */
  weekPlanCanvasOpen?: boolean;
  weekPlanDays?: import("./components/MemeWeekPlanCanvas").WeekPlanDayView[];
  weekPlanSelectedIndex?: number;
  onWeekPlanSelectDay?: (index: number) => void;
  activeWeekPlan?: import("../../services/apiClient").WeekPlanDto | null;
  isActivatingWeekPlan?: boolean;
  isCancellingWeekPlan?: boolean;
  canActivateWeekPlan?: boolean;
  onActivateWeekPlan?: () => void;
  onCancelWeekPlan?: () => void;
  onUseWeekPlanDay?: () => void;
  onCloseWeekPlanCanvas?: () => void;
  memeTemplates?: import("../../services/apiClient").MemeTemplateDto[];
  /** Non-destructive text overlays before compose burn-in. */
  editLayers?: ImageEditTextLayer[];
  selectedLayerId?: string | null;
  onSelectLayer?: (id: string) => void;
  onUpdateLayerPosition?: (id: string, patch: { xPct: number; yPct: number }) => void;
  /** When true, canvas preview loads canonical Smart Typography faces. */
  useCanonicalTypography?: boolean;
  /** Original raster used while editing a previously composed text stack. */
  editBaseImage?: string | null;
}

export interface ImageEditTextLayer {
  id: string;
  type: "base" | "text";
  visible: boolean;
  text?: string;
  xPct?: number;
  yPct?: number;
  fontSizePct?: number;
  color?: string;
  strokeColor?: string;
  /** Drop-shadow color (#RRGGBB). */
  shadowColor?: string;
  align?: "left" | "center" | "right";
  fontId?: "impact" | "inter" | "montserrat";
  /** Smart Typography face id (preview); compose maps to fontId. */
  faceId?: string;
  /** Stroke weight 0–12 (Image Studio typography characteristics). */
  outline?: number;
  /** Shadow offset strength 0–24. */
  shadow?: number;
  /** Letter spacing / tracking 0–24. */
  letterSpacing?: number;
  /** Line height multiplier 1–2.4. */
  lineHeightRatio?: number;
}

export interface EditPanelProps {
  resultImage: string | null;
  brightness: number;
  setBrightness: (val: number) => void;
  contrast: number;
  setContrast: (val: number) => void;
  saturation: number;
  setSaturation: (val: number) => void;
  isUpscaling: boolean;
  handleUpscale: () => void;
  isRemovingBg: boolean;
  handleRemoveBg: () => void;
  backgroundMode: "transparent" | "solid";
  setBackgroundMode: (mode: "transparent" | "solid") => void;
  backgroundColor: string;
  setBackgroundColor: (color: string) => void;
  isApplyingAdjust?: boolean;
  handleApplyAdjust?: () => void;
  isApplyingCompose?: boolean;
  handleApplyCompose?: () => void;
  /** Burns Adjust + Typography permanently (central Apply to Image). */
  isApplyingToImage?: boolean;
  handleApplyToImage?: () => void;
  hasPendingAdjust?: boolean;
  hasPendingText?: boolean;
  editLayers?: ImageEditTextLayer[];
  selectedLayerId?: string | null;
  onSelectLayer?: (id: string) => void;
  onAddTextLayer?: () => void;
  onDuplicateSelectedLayer?: () => void;
  onUpdateSelectedLayer?: (patch: Partial<ImageEditTextLayer>) => void;
  onRemoveSelectedLayer?: () => void;
  onToggleLayerVisible?: (id: string) => void;
  onMoveLayer?: (id: string, direction: "up" | "down") => void;
  editToolsDisabled?: boolean;
  editDisabledReason?: string;
  /** Allows applying an empty stack to remove previously baked text. */
  hasComposedText?: boolean;
  /** Smart Typography faces (full approved T3 catalog when enabled for the environment). */
  useCanonicalTypography?: boolean;
  onPublishClick?: () => void;
  onAnimateAsClipClick?: () => void;
  isAnimatingAsClip?: boolean;
  canAnimateAsClip?: boolean;
  animateCtaLabel?: string;
  onViewHistoryClick?: () => void;
  isPublishing?: boolean;
  isPublished?: boolean;
  className?: string;
}
