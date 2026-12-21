import {fitAudioToSequence} from './libraryMusicTimeline';
import type {PreviewSequenceSource} from './sequencePreview';
import {projectLibraryMusic,musicLinearGain,libraryMusicFrame,musicBeatRequestPath} from './libraryMusicTimeline';
import {useLibraryMusicPreview} from './useLibraryMusicPreview';
import type {TimelineEdlItem} from './AudioTimelineEditor';
import {CLIP_MUSIC_CATALOG} from '@/lib/storyCore/contracts/music-catalog';
import type {TransitionOptions,ClipTransitionType} from '@/lib/storyCore/contracts/transition-catalog';
import {analysisPrerequisite} from './analysisPrerequisite';
import {createMusicAudition} from './musicAudition';
import {renderDispatchFailureMessage} from './renderDispatchFailure';
import {legacyTextComposition} from './legacyTextComposition';
import {mediaAspectLabel} from '@/components/MediaAspectRatio';
import {clipPreviewGeometry,type OriginalMediaGeometry} from './clipPreviewGeometry';
import {useSequencePreview} from './useSequencePreview';
import {clipOutputDimensions,isClipOutputAspect,type ClipOutputAspect} from '@/lib/storyCore/contracts/clip-video';
import {timelineSourceSeekMs} from './timelinePlayhead';
import {useSourceWaveforms} from './useSourceWaveforms';
import {TransitionSuggestionControls} from './TransitionSuggestionControls';
import type {RequestedTransition} from './requestedTransition';
import {PolishCreatorCoach} from './PolishCreatorCoach';
import {EditorTooltip} from './EditorTooltip';
import {setPreviewAudioSource} from './previewAudioSource';
import {clipPreviewGains} from "./clipPreviewAudio";
import {canonicalLayerPosition,positionCanonicalLayer} from "../../lib/clipTypography/canonicalPosition";
import {ClipPreviewTransport} from './ClipPreviewTransport';
import {ClipSequenceCoach,type SequenceCoachAdvice} from './ClipSequenceCoach';
import { ClipImageOverlayInspector, ClipImageOverlayPreview } from './ClipImageOverlays';
import { normalizeClipImageOverlays, type ClipImageOverlay } from '@/lib/storyCore/contracts/clip-overlays';
import { ClipVideoInspector } from './ClipVideoInspector';
import { DEFAULT_CLIP_VIDEO, clipOutputDurationMs, clipVideoCss, normalizeClipVideoSettings, type ClipVideoSettings } from '@/lib/storyCore/contracts/clip-video';
import { ManualTimelinePanel } from './ManualTimelinePanel';
import {useEditorHistory} from './useEditorHistory';
import './clipStudioV3.css';
import {sourceWaveformsFromMedia,type SourceWaveform} from './audioWaveform';
import {clipDuckingWindows,clipAudioEnvelope} from './clipAudioEnvelope';
import {ClipMediaPanel} from './ClipMediaPanel';
import {BasicClipTextControls} from './BasicClipTextControls';
import {clipStudioV3Enabled} from '../ClipUpload/clipStudioEntryModel';
import {exportSavedClip} from '../ClipUpload/exportSavedClip';
import { clipTransitionPlan } from '@/lib/storyCore/contracts/clip-transitions';
import type { ManualTimeline,ManualClip } from './manualTimeline';
import {manualTimelineFromIR} from './manualTimeline';
﻿import { motion, AnimatePresence } from "motion/react";
import {
  Scissors, ScissorsLineDashed, ArrowLeftRight, SlidersHorizontal, ImagePlus, Info,
  Undo2,Redo2,
  Sparkles,
  CheckCircle2,
  Volume2,
  Maximize,
  BrainCircuit,
  ChevronRight,
  Clock,
  Music,
  Type,
  Zap,
  GripVertical,
  VolumeX,
  RotateCcw,
  Loader2,
  Wand2,
  ZoomIn,
  ZoomOut,
  Search,
  ChevronLeft,
  Play,
  Pause,
  Settings,
  Layout,
  Download,
  Film,
  Save,
} from "lucide-react";
import { SocialPlatformIcon } from "../../components/social/SocialPlatformIcon";
import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { ClipTypographyOverlay } from './ClipTypographyOverlay';
import { CanonicalTypographyControls } from './CanonicalTypographyControls';
import { editorTypography, typographyExtras } from '../../lib/clipTypography/editorTypography';
import {
  buildLayoutFromComposition,
  createEmptyComposition,
  draftFromPlan,
  type CanonicalCompositionDraft,
  type CanonicalLayerDraft,
} from '../../lib/clipTypography/canonicalAuthoring';
import { useCanonicalTypographyAuthorized } from '../../lib/clipTypography/useCanonicalTypographyAuthorized';
import { isOverlayActiveAtKeepMs, voiceOverlayStartOffsetSec } from './lib/voiceOverlayTiming';
import { useSearchParams, useParams, useNavigate } from "react-router-dom";
import {
  contentApi,
  type SocialPlatform,
} from "../../services/apiClient";
import { SocialPublishTargets } from "../../components/social/SocialPublishTargets";
import { buildGatewayProxyUrl } from "../../lib/authenticatedMediaUrl";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { cn, safeStringify } from "../../lib/utils";
import { MixGraphTap, MixMeterBars } from "./MixMeterBars";
import { setMixPreviewGains } from "./useMixAnalyser";
import { composeSocialCaption } from "./composeSocialCaption";
import { ComposeTimelinePanel } from "./ComposeTimelinePanel";
import { ClipCoachPanel, type CoachPreviewPayload } from './ClipCoachPanel';
import { SoundDesignPanel, type PersistedSoundDesign } from './SoundDesignPanel';
import { isHttpAudioUrl, resolveSfxPreviewUrl } from "./sfxPreviewCatalog";
import {
  RenderLayerProgressBanner,
  buildRenderLayers,
  estimateRenderLayerIndex,
  type RenderLayer,
  type RenderLayerPhase,
} from "./RenderLayerProgress";
import { ClipPublishPreview } from "./ClipPublishPreview";
import {
  pickCoachTransition,
  polishWindow,
  toClipRelativeTime,
  transitionsFromCoachBeats,
} from "./clipEnhanceCoach";
import {
  resolveCoachImpactPack,
  sanitizeCreatorContext,
  transitionsFromCoachSegments,
} from "./coachImpactPlan";
import { enhanceDefaultsFromBrief } from "./coachBriefEnhance";
import {
  beatPurpose,
  heuristicHighlightMarkers,
  markersInDuration,
  trimWindowFromBeats,
} from "./clipHighlightScan";
import { waitAtLeast, waitForClipTranscript } from "./clipPolishPrep";
import {
  DEFAULT_BOTTOM_CAPTION_PCT,
  DEFAULT_TOP_CAPTION_PCT,
  DraggableCaptionOverlay,
  overlayPctOrDefault,
} from "./DraggableCaptionOverlay";
import { safeLocalStorage } from "../../lib/safeStorage";
import { triggerHaptic } from "../../lib/vibration";
import { Slider } from "../../components/ui/slider";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Textarea } from "../../components/ui/textarea";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "../../components/ui/accordion";
import { Tooltip, TooltipContent, TooltipTrigger } from "../../components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "../../components/ui/select";
import { Separator } from "../../components/ui/separator";
import { SEO } from "../../components/SEO";
import { StudioPlanBanner } from "../../components/StudioPlanBanner";
import { useCreatorStudioContext } from "../../hooks/useCreatorStudioContext";
import { nicheFocusLabel } from "../../lib/weekPlan";
import { markPlanDayComplete } from "../../lib/weekPlanWorkflow";
import {
  CLIP_CAPTION_FONTS,
  CLIP_CAPTION_FONT_DEFAULT,
  clipCaptionFontCss,
  type ClipCaptionFontId,
} from "../../lib/clipCaptionFonts";

function firstSliderValue(v: number | readonly number[]): number {
  const n = Array.isArray(v) ? v[0] : v;
  return typeof n === "number" && Number.isFinite(n) ? n : 0;
}

const TRACKS = CLIP_MUSIC_CATALOG.map(track=>({...track,url:track.assetFile?`/music/${track.assetFile}`:track.url}));

const BGM_SELECT_ITEMS: Record<string, string> = {
  none: "None",
  ...Object.fromEntries(TRACKS.map((track) => [track.id, `${track.title} · ${track.genre}`])),
};

function bgmSelectLabel(trackId: string | null | undefined): string {
  if (!trackId) return BGM_SELECT_ITEMS.none;
  return TRACKS.find(track=>track.id===trackId)?.title ?? BGM_SELECT_ITEMS.none;
}

const CAPTION_STYLE_OPTIONS: Array<{ value: string; labelKey: string; fallback: string }> = [
  { value: "kinetic_hormozi", labelKey: "clip_editor.polish.meme.styles.kinetic", fallback: "Kinetic (Hormozi)" },
  { value: "clean_subtitle", labelKey: "clip_editor.polish.meme.styles.clean", fallback: "Clean subtitle" },
  { value: "impact_meme", labelKey: "clip_editor.polish.meme.styles.impact_meme", fallback: "Impact meme" },
  { value: "impact", labelKey: "clip_editor.polish.meme.styles.impact", fallback: "Impact (Classic)" },
  { value: "modern", labelKey: "clip_editor.polish.meme.styles.modern", fallback: "Modern Sans" },
  { value: "classic", labelKey: "clip_editor.polish.meme.styles.classic", fallback: "Classic Serif" },
  { value: "neon", labelKey: "clip_editor.polish.meme.styles.neon", fallback: "Neon Glow" },
];

/** Overlay text colors burned into Download/Render (ASS PrimaryColour). */
const CAPTION_TEXT_COLORS: Array<{ hex: string; label: string }> = [
  { hex: "#FFFFFF", label: "White" },
  { hex: "#FFE600", label: "Yellow" },
  { hex: "#00E5FF", label: "Cyan" },
  { hex: "#B8FF3C", label: "Lime" },
  { hex: "#FF4D9E", label: "Pink" },
  { hex: "#FF8A3D", label: "Orange" },
  { hex: "#FF3B3B", label: "Red" },
  { hex: "#111111", label: "Black" },
];

function formatClipApiError(err: unknown, fallback = "Something went wrong"): string {
  if (!err) return fallback;
  if (typeof err === "string") return err;
  const anyErr = err as { message?: string | string[]; error?: string };
  if (Array.isArray(anyErr?.message)) return anyErr.message.join(", ");
  if (typeof anyErr?.message === "string" && anyErr.message.trim()) return anyErr.message;
  if (typeof anyErr?.error === "string" && anyErr.error.trim()) return anyErr.error;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

function coachOverlayOnCut(
  time: number,
  cuts: Array<{ start: number; end: number; show: boolean }> | null,
): boolean {
  if (!cuts?.length) return true;
  return cuts.some(
    (c) => c.show && time >= c.start - 0.08 && time < c.end + 0.08,
  );
}

export default function ClipEditor() {
  const isClipStudioV3=clipStudioV3Enabled(import.meta.env.VITE_CLIP_STUDIO_V3);
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [clipOverlays,setClipOverlays]=useState<ClipImageOverlay[]>([]);
  const [editorVideo,setEditorVideo]=useState<ClipVideoSettings>(()=>({...DEFAULT_CLIP_VIDEO}));
  const currentDraftSignatureRef=useRef('');
  const [checkpointSaved,setCheckpointSaved]=useState(false);
  const [showSafeAreas,setShowSafeAreas]=useState(false);
  const [timelinePendingEdits,setTimelinePendingEdits]=useState(false);
  const [appliedTimeline,setAppliedTimeline]=useState<ManualTimeline|null>(null);
  const timelineSaveSyncRef=useRef<{signature:string;checkpoint:boolean}|null>(null);
  const [requestedTransition,setRequestedTransition]=useState<RequestedTransition>();
  const [automaticAssistanceRequest,setAutomaticAssistanceRequest]=useState<string>();
  const timelineDraftRef=useRef<ManualTimeline|null>(null);
  const [previewTimelineDraft,setPreviewTimelineDraft]=useState<ManualTimeline|null>(null);
  useEffect(()=>{timelineDraftRef.current=null;setPreviewTimelineDraft(null);},[id]);
  const timelinePendingRef=useRef(false);timelinePendingRef.current=timelinePendingEdits;
  const [savingCheckpoint,setSavingCheckpoint]=useState(false);
  const [appliedDraftSignature,setAppliedDraftSignature]=useState('');
  const [hasUnappliedChanges,setHasUnappliedChanges]=useState(false);
  const [hydratedProjectId,setHydratedProjectId]=useState<string|null>(null);
  const pendingAudioEdlRef=useRef<Parameters<typeof contentApi.patchSoundDesignEdl>[1]|null>(null);
  const [clipCheckpoints,setClipCheckpoints]=useState<Array<{version:number;contentHash:string;createdAt:string}>>([]);
  const manualSavingRef=useRef(false);
  const [appendingMedia,setAppendingMedia]=useState(false);
  const [soundDesignBusy,setSoundDesignBusy]=useState(false);
  const [sequenceCoachAdvice,setSequenceCoachAdvice]=useState<SequenceCoachAdvice|null>(null);
  const [analysisRenderReceipt,setAnalysisRenderReceipt]=useState<{id:string;ready:boolean}|null>(null);
  const setAnalysisRenderVerified=useCallback((ready:boolean,contentId:string)=>setAnalysisRenderReceipt({id:contentId,ready}),[]);
  const draftReceiptRef=useRef<{id:string;hash:string}|null>(null);
  const importedPreviewRef=useRef(false);
  const [sourceWaveforms,setSourceWaveforms]=useState<Record<string,SourceWaveform>>({});
  const sourcePreviewRef=useRef<{sequence:number;id:string;url:string}|null>(null);
  const sourcePreviewAbortRef=useRef<AbortController|null>(null);
  const [previewSourceId,setPreviewSourceId]=useState<string|undefined>();
  useEffect(()=>()=>{sourcePreviewAbortRef.current?.abort();if(sourcePreviewRef.current)URL.revokeObjectURL(sourcePreviewRef.current.url);sourcePreviewRef.current=null;},[]);
  const saveEditorDraft=useCallback(async(contentId:string,spec:Parameters<typeof contentApi.saveClipEdit>[1])=>{
    const receipt=draftReceiptRef.current;
    const saved=await contentApi.saveClipEdit(contentId,spec,receipt?.id===contentId?receipt.hash:undefined);
    setAnalysisRenderVerified(saved.clipExportReady===true,saved.id);
    if(saved.clipDraftHash&&receipt?.id===contentId)draftReceiptRef.current={id:contentId,hash:saved.clipDraftHash};
    return saved;
  },[]);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [renderStatus, setRenderStatus] = useState<string | null>(null);
  const renderStatusRef = useRef<string | null>(null);
  renderStatusRef.current = renderStatus;
  const isRenderingRef = useRef(false);
  isRenderingRef.current = isRendering;
  /** Prevents parallel Save & Render / resume pollers stacking GETs. */
  const renderPollLockRef = useRef(false);
  /** Collapsible Final Preview layer checklist (optimistic while worker is coarse). */
  const [renderLayers, setRenderLayers] = useState<RenderLayer[]>([]);
  const [renderLayerIndex, setRenderLayerIndex] = useState(0);
  const [renderLayerPhase, setRenderLayerPhase] = useState<RenderLayerPhase>("idle");
  const [renderDispatchMessage,setRenderDispatchMessage]=useState<string|null>(null);
  const [renderLayersExpanded, setRenderLayersExpanded] = useState(true);
  const renderProgressStartedAtRef = useRef(0);
  const [contentStatus, setContentStatus] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const step = searchParams.get("step") || "trim";
  const isAlreadyPublished = String(contentStatus || "").toLowerCase() === "published";
  /** Block burn-affecting edits while Final Preview is encoding. */
  const publishBlockedReason = isAlreadyPublished
    ? "This clip is already published. Publish is locked — use Download to export a new polished MP4."
    : null;
  const [isPlaying, setIsPlaying] = useState(false);
  const [trimStart, setTrimStart] = useState(0);

  // Dirty state tracking for navigation guard
  const [isDirty, setIsDirty] = useState(false);
  /** Ignore dirty marks while hydrating server state into form fields (refresh). */
  const suppressDirtyRef = useRef(true);
  const isLoaded = useRef(false);
  /** True after server clipEditSpec (or first metadata) applied — blocks trim corruption. */
  const specHydratedRef = useRef(false);
  const autoCaptionRanRef = useRef(false);
  const retryAnimateRanRef = useRef(false);
  const [trimEnd, setTrimEnd] = useState(30);
  const [currentTime, setCurrentTime] = useState(0);
  const [DURATION, setDuration] = useState(90);
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  /** Blob URL of the completed burn-in MP4 — shown in polish preview after Save & Render. */
  const [previewOriginal,setPreviewOriginal]=useState(false);
  const masterVideoSrcRef=useRef<string|null>(null);
  const [originalVideoSrc,setOriginalVideoSrc]=useState<string|null>(null);
  const [originalMediaGeometry,setOriginalMediaGeometry]=useState<OriginalMediaGeometry|null>(null);
  const [renderPreviewSrc, setRenderPreviewSrc] = useState<string | null>(null);
  const [renderPreviewDuration, setRenderPreviewDuration] = useState(0);
  const [videoLoading, setVideoLoading] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trimPreviewRef = useRef<HTMLDivElement | null>(null);
  const polishPreviewRef = useRef<HTMLDivElement | null>(null);
  /** Host after trim timeline for Sound Design Review (wider than sidebar). */
  const [soundReviewHost, setSoundReviewHost] = useState<HTMLDivElement | null>(null);
  const renderPreviewUrlRef = useRef<string | null>(null);
  const showingFinalRenderRef = useRef(false);
  const [activePolishTab, setActivePolishTab] = useState(
    () => (searchParams.get("action") === "hooks" ? "details" : "meme"),
  );
  /** Independent toggles — opening one category does not collapse others. */
  const [openPolishSections, setOpenPolishSections] = useState<string[]>(() =>
    searchParams.get("action") === "hooks" ? ["details"] : ["meme"],
  );
  const ensurePolishSectionOpen = useCallback((section: string) => {
    setActivePolishTab(section);
    setOpenPolishSections((prev) => (prev.includes(section) ? prev : [...prev, section]));
  }, []);
  const [isAnimateClip, setIsAnimateClip] = useState(false);

  const mergeSearchParams = useCallback(
    (updates: Record<string, string | null>) => {
      if(isClipStudioV3&&updates.step&&timelinePendingRef.current){toast.message('Apply your timeline edits before changing editor steps.');return;}
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(updates)) {
        if (value === null) next.delete(key);
        else next.set(key, value);
      }
      setSearchParams(next);
    },
    [searchParams, setSearchParams,isClipStudioV3],
  );
  const {
    profile,
    dueToday,
    categoryLabel,
    niches,
    nicheDialogOpen,
    setNicheDialogOpen,
    confirmNicheChange,
    applyDuePrompt,
    hasWeekPlan,
  } = useCreatorStudioContext("clip");
  const [clipVolume, setClipVolume] = useState(0.8);
  const [musicVolume, setMusicVolume] = useState(0.5);
  const [masterVolume, setMasterVolume] = useState(1.0);
  const [isClipMuted, setIsClipMuted] = useState(false);
  const [isPreviewMuted,setIsPreviewMuted]=useState(false);
  const [isMusicMuted, setIsMusicMuted] = useState(false);
  const [isMasterMuted, setIsMasterMuted] = useState(false);
  const soundOriginalSyncRef = useRef<{
    setFromLinear: (linear: number, muted: boolean) => void;
  } | null>(null);
  const soundMusicSyncRef = useRef<{ setMuted: (muted: boolean) => void } | null>(null);
  const syncingFromSrcRef = useRef(false);
  const [isPolishing, setIsPolishing] = useState(false);
  const [polishProgress, setPolishProgress] = useState(0);
  const [polishStep, setPolishStep] = useState(0);
  const [polishStepNotes, setPolishStepNotes] = useState<string[]>(["", "", ""]);
  const polishRunIdRef = useRef(0);
  const polishBusyRef = useRef(false);
  const [isDragging, setIsDragging] = useState<"start" | "end" | "playhead" | null>(null);
  const [finalTrim, setFinalTrim] = useState<{ start: number; end: number } | null>(null);

  // Music State
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [clipAspect, setClipAspect] = useState<ClipOutputAspect>('9:16');
  const [composeEnabled, setComposeEnabled] = useState(
    () => searchParams.get("compose") === "1",
  );
  const [manualCompose,setManualCompose]=useState(false);
  const [composeSources, setComposeSources] = useState<
    Array<{
      instanceId?:string;
      contentId: string;
      storageKey?: string;
      label?: string;
      order: number;
      inMs: number;
      outMs: number;
    }>
  >([]);
  const [composeTransitions, setComposeTransitions] = useState<
    Array<{
      afterIndex: number;
      type:ClipTransitionType;
      durationMs?: number;
      preserveDuration?: boolean;
      direction?:TransitionOptions['direction'];intensity?:number;maskMode?:TransitionOptions['maskMode'];maskX?:number;maskY?:number;maskSize?:number;maskTrack?:TransitionOptions['maskTrack'];
      sfxId?: string;
    }>
  >([]);
  useEffect(()=>{if(manualCompose&&composeSources.length){try{const plan=clipTransitionPlan(composeSources,composeTransitions);setTrimStart(0);setTrimEnd(plan.durationFrames/30);}catch{/* Timeline validation supplies the editable error. */}}},[manualCompose,composeSources,composeTransitions]);
  const [previewingTrackId, setPreviewingTrackId] = useState<string | null>(null);
  const [previewProgress, setPreviewProgress] = useState(0);
  const [title, setTitle] = useState("My Epic Clip");
  const [description, setDescription] = useState("");
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [hashtagDraft, setHashtagDraft] = useState("");
  const [socialPlatforms, setSocialPlatforms] = useState<SocialPlatform[]>([]);
  const [topText, setTopText] = useState("");
  const [bottomText, setBottomText] = useState("");
  const [topOverlay, setTopOverlay] = useState(DEFAULT_TOP_CAPTION_PCT);
  const [bottomOverlay, setBottomOverlay] = useState(DEFAULT_BOTTOM_CAPTION_PCT);
  const [memeCaptionStyle, setMemeCaptionStyle] = useState("kinetic_hormozi");
  const [captionFontId, setCaptionFontId] = useState<ClipCaptionFontId>(CLIP_CAPTION_FONT_DEFAULT);
  const [canonicalTypographyRaw, setCanonicalTypographyRaw] = useState<unknown>(undefined);
  const { authorized: t3Authorized } = useCanonicalTypographyAuthorized();
  const unavailableSavedLayout=isClipStudioV3&&canonicalTypographyRaw!=null&&!t3Authorized;
  const editsLocked=isRendering||appendingMedia||unavailableSavedLayout||(isClipStudioV3&&soundDesignBusy);
  // Always validate for studio preview/authoring. Env kill switch gates server save/export.
  const canonicalTypography = useMemo(
    () => editorTypography(canonicalTypographyRaw, true),
    [canonicalTypographyRaw],
  );
  const [t3Composition, setT3Composition] = useState<CanonicalCompositionDraft>(() =>
    createEmptyComposition(),
  );
  const [t3LayoutBusy, setT3LayoutBusy] = useState(false);
  const [t3LayoutError, setT3LayoutError] = useState<string | null>(null);
  const t3RebuildSeq = useRef(0);
  const [captionTextColor, setCaptionTextColor] = useState("#FFFFFF");
  const t3DurationMs = clipOutputDurationMs(Math.round(trimStart*1000),Math.max(Math.round(trimStart*1000)+1,Math.round(trimEnd*1000)),editorVideo.speed);
  const t3PlayheadMs = Math.max(0, Math.round((currentTime - trimStart) * 1000 / editorVideo.speed));

  const rebuildCanonicalFromComposition = useCallback(
    async (draft: CanonicalCompositionDraft, debounce = false) => {
      const seq = ++t3RebuildSeq.current;
      setT3LayoutBusy(true);
      setT3LayoutError(null);
      try {
        if (debounce) await new Promise<void>(resolve => setTimeout(resolve, 48));
        if (seq !== t3RebuildSeq.current) return;
        const hasText = draft.layers.some((l) => l.text.trim().length > 0);
        if (!hasText) {
          if (seq !== t3RebuildSeq.current) return;
          setCanonicalTypographyRaw(null);
          setTopText('');setBottomText('');setHooks([]);
          return;
        }
        const plan = await buildLayoutFromComposition(draft, {
          aspect: clipAspect,
          durationMs: Math.max(34, Math.round((trimEnd - trimStart) * 1000 / editorVideo.speed)),
        });
        if (seq !== t3RebuildSeq.current) return;
        setCanonicalTypographyRaw(plan);
        const primary = draft.layers.find((l) => l.text.trim()) ?? draft.layers[0];
        if (primary?.text != null) {
          setTopText(primary.text.slice(0, 50));
          setBottomText('');
        }
        if (primary?.faceId && CLIP_CAPTION_FONTS.some((f) => f.id === primary.faceId)) {
          setCaptionFontId(primary.faceId as ClipCaptionFontId);
        }
      } catch (err) {
        if (seq !== t3RebuildSeq.current) return;
        const message = err instanceof Error ? err.message : 'Typography layout failed';
        if (message === 'NO_TYPOGRAPHY_LAYERS') {
          setCanonicalTypographyRaw(null);
          setTopText('');setBottomText('');setHooks([]);
          setT3LayoutError(null);
          return;
        }
        setT3LayoutError(message);
      } finally {
        if (seq === t3RebuildSeq.current) setT3LayoutBusy(false);
      }
    },
    [clipAspect, trimEnd, trimStart, editorVideo.speed],
  );

  const onT3CompositionChange = useCallback(
    (next: CanonicalCompositionDraft) => {
      const selectionOnly=next.safeInset===t3Composition.safeInset&&JSON.stringify(next.layers)===JSON.stringify(t3Composition.layers);
      setT3Composition(next);
      if(selectionOnly)return;
      setHasUnappliedChanges(true);
      void rebuildCanonicalFromComposition(next);
    },
    [rebuildCanonicalFromComposition,t3Composition],
  );

  const onT3PatchActive = useCallback(
    (patch: Partial<CanonicalLayerDraft>) => {
      setHasUnappliedChanges(true);
      setT3Composition((prev) => {
        const next: CanonicalCompositionDraft = {
          ...prev,
          layers: prev.layers.map((layer) =>
            layer.id === prev.activeLayerId ? { ...layer, ...patch } : layer,
          ),
        };
        const continuous = ['fontSize', 'lineHeightRatio', 'letterSpacing', 'outline', 'shadow']
          .some(key => key in patch);
        void rebuildCanonicalFromComposition(next, continuous);
        return next;
      });
    },
    [rebuildCanonicalFromComposition],
  );

  const onT3SelectLayer = useCallback((layerId:string)=>{
    setT3Composition(previous=>previous.activeLayerId===layerId?previous:{...previous,activeLayerId:layerId});
  },[]);

  const onT3PositionChange=useCallback((layerId:string,patch:Pick<CanonicalLayerDraft,'positionX'|'verticalAnchor'>)=>{
    if(t3LayoutBusy)return;
    const current=editorTypography(canonicalTypographyRaw,true).plan;
    if(!current)return;
    setHasUnappliedChanges(true);
    const moved=positionCanonicalLayer(current,layerId,patch,t3Composition.safeInset);
    const actual=canonicalLayerPosition(moved,layerId,t3Composition.safeInset)??patch;
    setCanonicalTypographyRaw(moved);
    setT3Composition(previous=>({...previous,activeLayerId:layerId,layers:previous.layers.map(layer=>layer.id===layerId?{...layer,...actual}:layer)}));
  },[canonicalTypographyRaw,t3Composition.safeInset,t3LayoutBusy]);

  const previewPlaybackGenRef = useRef(0);
  useEffect(() => () => { ++t3RebuildSeq.current; }, [id]);
  const [hooks, setHooks] = useState<Array<{ text: string; startMs: number; durationMs: number; styleId?: string }>>([]);
  /** AI alternatives from Generate hooks — pick one to overwrite the active on-clip hook. */
  const [hookOptions, setHookOptions] = useState<
    Array<{ text: string; startMs: number; durationMs: number; styleId?: string }>
  >([]);
  const [selectedHookOptionIndex, setSelectedHookOptionIndex] = useState<number | null>(null);
  // Opt-in: silence cuts only run on Final Render (not Studio play). Default off
  // so a 5s preview does not burn down to ~1s of "non-silent" audio.
  const [silenceEnabled, setSilenceEnabled] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isGeneratingHooks, setIsGeneratingHooks] = useState(false);
  const [transcriptPreview, setTranscriptPreview] = useState("");
  const [isGeneratingTitle, setIsGeneratingTitle] = useState(false);
  const [isGeneratingCaption, setIsGeneratingCaption] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [prompt, setPrompt] = useState(searchParams.get("prompt") || "");
  /** Raw uploads must not inherit Coach calendar briefs as Creator Context. */
  const [isUserUploadClip, setIsUserUploadClip] = useState(false);
  const [coachAdvice, setCoachAdvice] = useState<{ context: string; advice: string } | null>(null);
  const [coachMeta, setCoachMeta] = useState<{ mode?: string; contentType?: string } | null>(null);
  const [coachTextCuts, setCoachTextCuts] = useState<
    Array<{ start: number; end: number; show: boolean }> | null
  >(null);
  const [coachStitchJoins, setCoachStitchJoins] = useState<
    Array<
      | "none"
      | "cut"
      | "crossfade"
      | "fade_in"
      | "fade_out"
      | "flash"
      | "dissolve"
      | "split"
      | "wipe"
      | "slide"
      | "zoom"
      | "circle"
    >
  >([]);
  /** True after Apply to clip — keep multi-cut order through Polish / Download. */
  const [coachViralApplied, setCoachViralApplied] = useState(false);
  /** Restored from clipEditSpec.extras.soundDesign so Sound Design skips re-Analyze. */
  const [persistedSoundDesign, setPersistedSoundDesign] = useState<PersistedSoundDesign | null>(
    null,
  );
  /** True after Apply / plan in this session (persisted may lag until reload). */
  const [soundDesignMixActive, setSoundDesignMixActive] = useState(false);
  /** Sound Design SRC/AMB bars own these levels — Polish Original/BGM must not double them. */
  const libraryMusicProjection=useMemo(()=>isClipStudioV3?projectLibraryMusic(persistedSoundDesign,{
    trackId:selectedTrackId,durationMs:previewTimelineDraft?clipTransitionPlan(previewTimelineDraft.sources,previewTimelineDraft.transitions).durationFrames*1000/30/editorVideo.speed:Math.max(34,(trimEnd-trimStart)/editorVideo.speed*1000),
    volume:musicVolume,muted:isMusicMuted||musicVolume<=.0001,originalVolume:clipVolume,originalMuted:isClipMuted,
  }):{snapshot:persistedSoundDesign,music:null},[isClipStudioV3,persistedSoundDesign,selectedTrackId,trimEnd,trimStart,editorVideo.speed,musicVolume,isMusicMuted,clipVolume,isClipMuted,previewTimelineDraft]);
  const effectiveSoundDesign=libraryMusicProjection.snapshot;
  const stageAudioDraft=(snapshot:PersistedSoundDesign,items:TimelineEdlItem[])=>{
    pendingAudioEdlRef.current={audioEdl:items.map(item=>({id:item.id,type:item.type,startMs:item.startMs,endMs:item.endMs,sourceInMs:item.sourceInMs,gainEnvelope:item.gainEnvelope,gainDb:item.gainDb,fadeInMs:item.fadeInMs,fadeOutMs:item.fadeOutMs,enabled:item.enabled,assetId:item.assetId,metadata:item.metadata})),durationMs:Math.max(1000,Math.round((trimEnd-trimStart)/editorVideo.speed*1000))};
    const music=items.find(item=>item.type==='music');
    if(music){setSelectedTrackId(music.assetId??selectedTrackId);setMusicVolume(musicLinearGain(music.gainDb));setIsMusicMuted(!music.enabled);}
    else if(selectedTrackId)setSelectedTrackId(null);
    setPersistedSoundDesign(snapshot);setHasUnappliedChanges(true);setCheckpointSaved(false);
  };

  const changeLibraryMusic=(trackId:string|null,volume=musicVolume,muted=isMusicMuted)=>{
    const base=pendingAudioEdlRef.current?{...persistedSoundDesign,audioEdl:pendingAudioEdlRef.current.audioEdl}:persistedSoundDesign;
    const projection=projectLibraryMusic(base,{trackId,volume,muted,durationMs:(trimEnd-trimStart)/editorVideo.speed*1000,originalVolume:clipVolume,originalMuted:isClipMuted});
    setSelectedTrackId(trackId);setMusicVolume(volume);setIsMusicMuted(muted);
    if(projection.snapshot)stageAudioDraft(projection.snapshot,projection.snapshot.audioEdl as TimelineEdlItem[]);
  };
  const soundDesignOwnsOriginal = useMemo(() => {
    if (!soundDesignMixActive && !persistedSoundDesign) return false;
    const edl = Array.isArray(persistedSoundDesign?.audioEdl)
      ? persistedSoundDesign!.audioEdl!
      : [];
    if (edl.some((d) => d && typeof d === "object" && (d as { type?: string }).type === "original")) {
      return true;
    }
    return soundDesignMixActive;
  }, [soundDesignMixActive, persistedSoundDesign]);
  const soundDesignOwnsAmbience = useMemo(() => {
    const edl = Array.isArray(persistedSoundDesign?.audioEdl)
      ? persistedSoundDesign!.audioEdl!
      : [];
    return edl.some(
      (d) =>
        d &&
        typeof d === "object" &&
        (d as { type?: string; enabled?: boolean }).type === "ambience" &&
        (d as { enabled?: boolean }).enabled !== false,
    );
  }, [persistedSoundDesign,id]);
  const storyMusicLayers=!!persistedSoundDesign?.audioEdl?.some(raw=>raw&&typeof raw==='object'&&(raw as {metadata?:{storyAudioRole?:string}}).metadata?.storyAudioRole==='music');
  /** Live Studio mix for commentary/Foley (EDL is keep-window relative). */
  const soundOverlayClips = useMemo(() => {
    const edl = Array.isArray(persistedSoundDesign?.audioEdl)
      ? persistedSoundDesign!.audioEdl!
      : [];
    const out: Array<{
      id: string;
      startMs: number;
      endMs?: number;
      url: string;
      gain: number;
      type: "voice" | "foley" | "ambience" | "music";
      sourceInMs?:number;gainEnvelope?:Array<{startMs:number;endMs:number;gain:number}>;duckWindows?:Array<{startMs:number;endMs:number;gain:number}>;
      fadeInMs?:number;
      fadeOutMs?:number;
    }> = [];
    for (const raw of edl) {
      if (!raw || typeof raw !== "object") continue;
      const it = raw as {
        id?: string;
        type?: string;
        startMs?: number;
        endMs?: number;
        enabled?: boolean;
        assetId?: string;
        sourceUrl?: string;
        gainDb?: number;
        fadeInMs?:number;
        fadeOutMs?:number;
        metadata?: { type?: string;generatedContentId?:string };
        sourceInMs?:number;gainEnvelope?:Array<{startMs:number;endMs:number;gain:number}>;
      };
      if (!it.id || (it.type !== "voice" && it.type !== "foley" && it.type !== "ambience" && !(storyMusicLayers&&it.type==='music'))) continue;
      if (it.enabled === false) continue;
      const startMs = Number(it.startMs);
      if (!Number.isFinite(startMs)) continue;
      let url: string | null = null;
      if(it.metadata?.generatedContentId){url=buildGatewayProxyUrl(`/content/${encodeURIComponent(it.metadata.generatedContentId)}/media`);}
      else if (it.type === "foley" || it.type === "ambience" || it.type==='music') {
        url =
          resolveSfxPreviewUrl(it.assetId, it.metadata?.type, it.sourceUrl) ||
          (isHttpAudioUrl(it.sourceUrl) ? it.sourceUrl! : null);
      } else if(id&&it.assetId?.startsWith('users/')){
        url=buildGatewayProxyUrl(`/content/${id}/sound-design/audio/${encodeURIComponent(it.id)}`);
      } else if (isHttpAudioUrl(it.sourceUrl)) {
        url = it.sourceUrl!;
      }
      if (!url) continue;
      const gainDb = typeof it.gainDb === "number" ? it.gainDb : 0;
      const gain = Math.min(
        1.5,
        Math.max(0, Math.pow(10, Math.min(12, Math.max(-60, gainDb)) / 20)),
      );
      out.push({
        id: String(it.id),
        startMs,
        endMs: typeof it.endMs === "number" ? it.endMs : undefined,
        url,
        gain,
        type: it.type as "voice"|"foley"|"ambience"|"music",
        sourceInMs:it.sourceInMs,gainEnvelope:it.gainEnvelope,duckWindows:clipDuckingWindows(edl,it.type,persistedSoundDesign?.audioStoryPlan?.mix?.duckingRules),
        fadeInMs:it.fadeInMs,
        fadeOutMs:it.fadeOutMs,
      });
    }
    return out;
  }, [persistedSoundDesign,id,storyMusicLayers]);
  const soundOverlayAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const soundOverlayFiredRef = useRef<Set<string>>(new Set());
  const coachStitchIndexRef = useRef(0);
  /** True while playing the full Coach moment playlist (not a single Preview cut). */
  const coachStitchPlayRef = useRef(false);
  const isReviewingTrimRef = useRef(false);
  const [cropMode, setCropMode] = useState<"face" | "center">("face");

  // Enhancement States
  const [isNoiseReduced, setIsNoiseReduced] = useState(false);
  const [colorCorrection, setColorCorrection] = useState(0);
  const [isAutoColorEnabled, setIsAutoColorEnabled] = useState(false);
  const [enhanceShowOriginal, setEnhanceShowOriginal] = useState(false);
  const [transitionSuggestions, setTransitionSuggestions] = useState<{ time: number; type: string; caption?: string; sfx?: string }[]>([]);
  const [appliedTransitions, setAppliedTransitions] = useState<{ time: number; type: string; caption?: string; sfx?: string }[]>([]);
  const [, setTransitionPreview] = useState<{
    type: string;
    caption?: string;
    sfx?: string;
  } | null>(null);
  const [isGeneratingTransitions, setIsGeneratingTransitions] = useState(false);
  const [publishPreviewOpen, setPublishPreviewOpen] = useState(false);
  const transitionPreviewTimerRef = useRef<number | null>(null);
  const transitionFiredKeysRef = useRef<Set<string>>(new Set());
  const transitionPreviewActiveRef = useRef(false);
  useEffect(() => {
    return () => {
      if (transitionPreviewTimerRef.current) {
        window.clearTimeout(transitionPreviewTimerRef.current);
      }
      transitionFiredKeysRef.current.clear();
    };
  }, []);

  const effectiveVideo=useMemo(()=>{
    const strength=Math.max(0,Math.min(1,colorCorrection/100));
    return {...editorVideo,brightness:Math.min(2,editorVideo.brightness*(1+strength*0.12)),saturate:Math.min(3,editorVideo.saturate*(1+strength*0.45)),contrast:Math.min(2,editorVideo.contrast*(1+strength*0.18))};
  },[editorVideo,colorCorrection]);
  const previewFilterStyle = enhanceShowOriginal ? undefined : clipVideoCss(effectiveVideo);

  const normalizeHashtag = (tag: string) => {
    const cleaned = tag.trim().replace(/^#+/, "").replace(/\s+/g, "");
    return cleaned ? `#${cleaned}` : "";
  };

  const addHashtagFromDraft = () => {
    const parts = hashtagDraft.split(/[\s,]+/).map(normalizeHashtag).filter(Boolean);
    if (!parts.length) return;
    setHashtags((prev) => {
      const next = [...prev];
      for (const tag of parts) {
        if (!next.includes(tag) && next.length < 20) next.push(tag);
      }
      return next;
    });
    setHashtagDraft("");
  };

  const musicAuditionRef = useRef<ReturnType<typeof createMusicAudition>|null>(null);
  const mixBgmRef = useRef<HTMLAudioElement | null>(null);
  const mixBgmTrackIdRef = useRef<string | null>(null);


  const timelineRef = useRef<HTMLDivElement>(null);

  // Preview-only web fonts (burn-in uses media-worker OFL TTFs)
  useEffect(() => {
    const linkId = "nxclip-caption-fonts";
    if (document.getElementById(linkId)) return;
    const link = document.createElement("link");
    link.id = linkId;
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Anton&family=Bebas+Neue&family=Inter:wght@700&family=Montserrat:wght@900&display=swap";
    document.head.appendChild(link);
  }, []);

  // Load real clip media for this content id (F6 Phase 0 foundation).
  useEffect(() => {
    if (!id) return;
    specHydratedRef.current=false;setHydratedProjectId(null);
    setCanonicalTypographyRaw(undefined);
    let cancelled = false;
    let objectUrl: string | null = null;
    (async () => {
      setVideoLoading(true);
      try {
        // Drafts after upload live on /content/mine/:id — /content/:id is published-only (404).
        const item = await contentApi.getOwnedContentById(id, { suppressErrorLog: true });
        if (cancelled) return;
        if (item.title) setTitle(item.title);
        if (item.description) {
          setDescription(item.description);
        } else {
          const inheritedCaption = item.selectedCaption || item.captions?.[0];
          if (inheritedCaption) setDescription(inheritedCaption);
        }
        if (Array.isArray(item.captions) && item.captions.length) {
          setAiSuggestions(item.captions.slice(0, 3));
        }
        if (item.status) setContentStatus(String(item.status));
        setAnalysisRenderVerified(item.clipExportReady===true,item.id);
        {
          const st = String(item.renderStatus || "").toLowerCase();
          const extras =
            item.clipEditSpec?.extras && typeof item.clipEditSpec.extras === "object"
              ? (item.clipEditSpec.extras as Record<string, unknown>)
              : {};
          const quality = String(extras.renderQuality || "");
          const hasHash = typeof extras.renderSpecHash === "string" && extras.renderSpecHash;
          // Copy-fallback / unverified "completed" must not unlock Final Preview.
          if (st === "completed" && (quality === "fallback" || !hasHash)) {
            setRenderStatus("idle");
            setIsDirty(true);
          } else {
            if (item.renderStatus) setRenderStatus(item.renderStatus);
            if (st === "completed") setIsDirty(false);
          }
        }
        const spec = item.clipEditSpec;
        setTopText(spec?.captions?.topText??'');setBottomText(spec?.captions?.bottomText??'');setHooks(spec?.hooks??[]);
        importedPreviewRef.current=Array.isArray(spec?.extras?.importedMedia);
        setSourceWaveforms(sourceWaveformsFromMedia(spec?.extras?.importedMedia));
        if(item.clipDraftHash&&(Array.isArray(spec?.extras?.importedMedia)||spec?.extras?.stillExecution||spec?.extras?.videoExecution))draftReceiptRef.current={id:item.id,hash:item.clipDraftHash};
        try{setEditorVideo(normalizeClipVideoSettings(spec?.extras?.editorVideoDraft??spec?.extras?.editorVideo)??{...DEFAULT_CLIP_VIDEO});}catch{setEditorVideo({...DEFAULT_CLIP_VIDEO});}
        try{const speed=normalizeClipVideoSettings(spec?.extras?.editorVideo)?.speed??1;setClipOverlays(normalizeClipImageOverlays(spec?.extras?.clipOverlays,clipOutputDurationMs(Number(spec?.inMs??0),Number(spec?.outMs??1000),speed)));}catch{setClipOverlays([]);}
        const checkpoints=spec?.extras?.clipEditorRevisions;
        if(Array.isArray(checkpoints))setClipCheckpoints(checkpoints as Array<{version:number;contentHash:string;createdAt:string}>);
        const savedCompose = (spec as {compose?: {aspect?: string;editor?:string}} | undefined)?.compose;
        setManualCompose(savedCompose?.editor==='clip-studio-v3');
        setSequenceCoachAdvice(spec?.extras?.clipCoach as SequenceCoachAdvice??null);
        const savedAspect = savedCompose?.aspect || spec?.aspect;
        setClipAspect(isClipOutputAspect(savedAspect) ? savedAspect : '9:16');
        {
          const rawLayout = spec?.extras?.canonicalTypography;
          setCanonicalTypographyRaw(rawLayout);
          const parsed = editorTypography(rawLayout, true);
          const durationGuess = Math.max(
            1000,
            typeof spec?.outMs === 'number' && typeof spec?.inMs === 'number'
              ? Math.round(spec.outMs - spec.inMs)
              : Math.round((trimEnd - trimStart) * 1000),
          );
          if (parsed.plan) {
            setT3Composition(draftFromPlan(parsed.plan, '', durationGuess));
          } else {
            setT3Composition(legacyTextComposition(spec??{},durationGuess,savedAspect));
          }
        }
        const isAnimate =
          Boolean(spec?.animate) ||
          Boolean(spec?.sourceContentId) ||
          String(item.contentType || "").toLowerCase().includes("animate");
        setIsAnimateClip(isAnimate);
        const storageKey = String(item.storageKey || "");
        const userUpload =
          storageKey.startsWith("uploads/") && !isAnimate;
        setIsUserUploadClip(userUpload);
        if (spec) {
          if (typeof spec.inMs === "number") setTrimStart(spec.inMs / 1000);
          if (typeof spec.outMs === "number") setTrimEnd(spec.outMs / 1000);
          if (typeof spec.inMs === "number" && typeof spec.outMs === "number") {
            setFinalTrim({ start: spec.inMs / 1000, end: spec.outMs / 1000 });
          }
          setSelectedTrackId(spec.bgmTrackId && spec.bgmTrackId !== "none" ? spec.bgmTrackId : null);
          const compose = (spec as { compose?: { enabled?: boolean; editor?: string; sources?: any[]; transitions?: any[] } })
            .compose;
          if (compose?.enabled && Array.isArray(compose.sources) && compose.sources.length >= 1) {
            setComposeEnabled(true);
            if(spec.extras?.timelineIR){
              const sequence=manualTimelineFromIR(spec.extras.timelineIR);
              setComposeSources(sequence.sources.map(source=>({...source,label:compose.sources?.find((row:{contentId:string;label?:string})=>row.contentId===source.contentId)?.label})));
              setComposeTransitions(sequence.transitions.map(join=>compose.editor==='clip-studio-v3'?{...join,preserveDuration:true}:join));
            }else{
              setComposeSources(compose.sources);
              setComposeTransitions((compose.transitions ?? []).map(join=>compose.editor==='clip-studio-v3'?{...join,preserveDuration:true}:join));
            }
          }
          if (typeof spec.voiceVolume === "number") {
            const vv = Math.min(1, Math.max(0, spec.voiceVolume));
            setClipVolume(vv);
            setIsClipMuted(vv <= 0);
          }
          if (typeof spec.bgmVolume === "number") {
            const bv = Math.min(1, Math.max(0, spec.bgmVolume));
            setMusicVolume(bv);
            setIsMusicMuted(bv <= 0);
          }
          if (typeof spec.masterVolume === "number") setMasterVolume(Math.min(1.5, Math.max(0, spec.masterVolume)));
          setTopOverlay(
            overlayPctOrDefault(spec.captions?.topX, spec.captions?.topY, DEFAULT_TOP_CAPTION_PCT),
          );
          setBottomOverlay(
            overlayPctOrDefault(
              spec.captions?.bottomX,
              spec.captions?.bottomY,
              DEFAULT_BOTTOM_CAPTION_PCT,
            ),
          );
          if (spec.captions?.styleId) setMemeCaptionStyle(spec.captions.styleId);
          if (spec.captions?.fontId) {
            const allowed = CLIP_CAPTION_FONTS.some((f) => f.id === spec.captions?.fontId);
            if (allowed) setCaptionFontId(spec.captions.fontId as ClipCaptionFontId);
          }
          if (
            typeof spec.captions?.textColor === "string" &&
            /^#[0-9A-Fa-f]{6}$/.test(spec.captions.textColor.trim())
          ) {
            setCaptionTextColor(spec.captions.textColor.trim().toUpperCase());
          }
          {
            const extras = spec.extras as Record<string, unknown> | undefined;
            const opts = extras?.hookOptions;
            if (Array.isArray(opts) && opts.length) {
              setHookOptions(
                opts
                  .filter((h): h is { text: string; startMs?: number; durationMs?: number; styleId?: string } =>
                    Boolean(h && typeof h === "object" && typeof (h as { text?: unknown }).text === "string"),
                  )
                  .map((h) => ({
                    text: String(h.text).slice(0, 80),
                    startMs: Math.max(0, Math.round(Number(h.startMs) || 0)),
                    durationMs: Math.max(400, Math.round(Number(h.durationMs) || 2200)),
                    styleId: typeof h.styleId === "string" ? h.styleId : undefined,
                  })),
              );
              const active = (spec.captions?.topText || spec.hooks?.[0]?.text || "").trim().toLowerCase();
              if (active) {
                const idx = opts.findIndex(
                  (h) =>
                    h &&
                    typeof h === "object" &&
                    typeof (h as { text?: unknown }).text === "string" &&
                    String((h as { text: string }).text).trim().toLowerCase() === active,
                );
                setSelectedHookOptionIndex(idx >= 0 ? idx : null);
              }
            }
          }
          if (typeof spec.silence?.enabled === "boolean") {
            setSilenceEnabled(spec.silence.enabled);
          }
          if (spec.transcript) {
            setTranscriptPreview(spec.transcript);
          } else if (Array.isArray(spec.transcriptWords) && spec.transcriptWords.length > 0) {
            setTranscriptPreview(
              spec.transcriptWords
                .map((w) => (typeof w?.word === "string" ? w.word : ""))
                .filter(Boolean)
                .join(" "),
            );
          }
          {
            const storedContext =
              typeof spec.creatorContext === "string"
                ? spec.creatorContext
                : typeof spec.polishPrompt === "string"
                  ? spec.polishPrompt
                  : "";
            const dueBrief = applyDuePrompt();
            // Uploaded event footage: ignore auto-injected Coach calendar briefs.
            // nxClip-generated / I2V clips may keep the day brief as polish context.
            const weekPlanBrief =
              Boolean(dueBrief && storedContext.trim() === dueBrief.trim()) ||
              (/—\s*Niche:/i.test(storedContext) &&
                /—\s*Focus:/i.test(storedContext));
            if (userUpload && weekPlanBrief) {
              setPrompt("");
            } else if (storedContext) {
              setPrompt(sanitizeCreatorContext(storedContext));
            }
          }
          const extras = (spec as { extras?: Record<string, unknown> }).extras;
          const viralOn = extras?.viralEditApplied === true;
          setCoachViralApplied(viralOn);
          {
            const sd = extras?.soundDesign;
            if (sd && typeof sd === "object") {
              const typed = sd as PersistedSoundDesign;
              setPersistedSoundDesign(typed);
              const savedMusic=(typed.audioEdl??[]).find(row=>Boolean(row&&typeof row==='object'&&'type' in row&&row.type==='music')) as TimelineEdlItem|undefined;
              if(isClipStudioV3&&savedMusic){setMusicVolume(musicLinearGain(savedMusic.gainDb));setIsMusicMuted(savedMusic.enabled===false||spec.bgmVolume===0);}
              const edl = Array.isArray(typed.audioEdl) ? typed.audioEdl : [];
              if (edl.length > 0 || typed.audioStoryPlan) {
                setSoundDesignMixActive(true);
              }
            } else {
              setPersistedSoundDesign(null);
            }
          }
          const coach = extras?.clipCoach as
            | {
                creativeBrief?: {
                  creatorContext?: string;
                  mode?: string;
                  contentType?: string;
                };
                editPlan?: {
                  segments?: Array<{ start: number; end: number; purpose?: string }>;
                  hookOverlay?: string;
                  contextOverlay?: string;
                  captionStyle?: string;
                };
              }
            | undefined;
          if (viralOn) {
            const segs = coach?.editPlan?.segments || [];
            const textFlags = Array.isArray(extras?.coachCutText)
              ? (extras.coachCutText as boolean[])
              : segs.map(() => true);
            if (segs.length) {
              setCoachTextCuts(
                segs.map((s, i) => ({
                  start: s.start,
                  end: s.end,
                  show: textFlags[i] !== false,
                })),
              );
              const joinsRaw = Array.isArray(extras?.coachCutTransitions)
                ? (extras.coachCutTransitions as Array<{ type?: string }>)
                : [];
              setCoachStitchJoins(
                segs.slice(0, -1).map((_, i) => {
                  const t = String(joinsRaw[i]?.type || "flash").toLowerCase();
                  const allowed = new Set([
                    "none",
                    "cut",
                    "crossfade",
                    "fade_in",
                    "fade_out",
                    "flash",
                    "dissolve",
                    "split",
                    "wipe",
                    "slide",
                    "zoom",
                    "circle",
                  ]);
                  return (allowed.has(t) ? t : "flash") as (typeof coachStitchJoins)[number];
                }),
              );
            }
            // Restore overlays + context from the applied Coach plan after refresh.
            const briefCtx = String(coach?.creativeBrief?.creatorContext || "").trim();
            if (briefCtx) setPrompt(sanitizeCreatorContext(briefCtx));
            if (coach?.editPlan?.hookOverlay?.trim()) {
              setTopText(coach.editPlan.hookOverlay.trim().slice(0, 120));
            }
            if (coach?.editPlan?.contextOverlay?.trim()) {
              setBottomText(coach.editPlan.contextOverlay.trim().slice(0, 120));
            }
            if (coach?.editPlan?.captionStyle) {
              setMemeCaptionStyle(
                coach.editPlan.captionStyle === "kinetic_hormozi"
                  ? "kinetic_hormozi"
                  : "clean_subtitle",
              );
            }
            if (coach?.creativeBrief?.mode || coach?.creativeBrief?.contentType) {
              setCoachMeta({
                mode: coach.creativeBrief.mode,
                contentType: coach.creativeBrief.contentType,
              });
            }
          } else {
            setCoachTextCuts(null);
            setCoachStitchJoins([]);
          }
          const extrasHashtags = extras?.hashtags;
          if (Array.isArray(extrasHashtags)) {
            setHashtags(
              extrasHashtags
                .filter((h): h is string => typeof h === "string")
                .map((h) => (h.startsWith("#") ? h : `#${h}`)),
            );
          } else {
            const inheritedTags = item.selectedHashtags || item.hashtagSets?.[0];
            if (Array.isArray(inheritedTags) && inheritedTags.length) {
              setHashtags(
                inheritedTags
                  .filter((h): h is string => typeof h === "string")
                  .map((h) => (h.startsWith("#") ? h : `#${h}`)),
              );
            }
          }
          const extrasTransitions = extras?.transitions;
          if (Array.isArray(extrasTransitions)) {
            setAppliedTransitions(
              extrasTransitions
                .filter((s): s is { time: number; type: string; caption?: string; sfx?: string } =>
                  Boolean(s && typeof s === "object" && typeof (s as { type?: unknown }).type === "string"),
                )
                .map((s) => ({
                  time: Number((s as { time?: number }).time) || 0,
                  type: String((s as { type: string }).type),
                  caption: typeof (s as { caption?: unknown }).caption === "string" ? (s as { caption: string }).caption : undefined,
                  sfx: typeof (s as { sfx?: unknown }).sfx === "string" ? (s as { sfx: string }).sfx : undefined,
                })),
            );
          }
          const enhance =
            (spec.enhance as { noiseReduced?: boolean; colorCorrection?: number } | undefined) ||
            (extras?.enhance as { noiseReduced?: boolean; colorCorrection?: number } | undefined);
          if (enhance) {
            if (typeof enhance.noiseReduced === "boolean") setIsNoiseReduced(enhance.noiseReduced);
            if (typeof enhance.colorCorrection === "number") setColorCorrection(enhance.colorCorrection);
          }
          specHydratedRef.current = true;setHydratedProjectId(id);
        } else {
          // Restore per-clip local draft only when server has no blueprint yet
          const savedData = safeLocalStorage.getItem(`nexaclip_editor_autosave:${id}`);
          if (savedData) {
            try {
              const parsed = JSON.parse(savedData);
              setCanonicalTypographyRaw(parsed.canonicalTypography);
              {
                const parsedLayout = editorTypography(parsed.canonicalTypography, true);
                if (parsedLayout.plan) {
                  const durationGuess = Math.max(
                    1000,
                    Math.round(
                      ((parsed.trimEnd ?? trimEnd) - (parsed.trimStart ?? trimStart)) * 1000,
                    ),
                  );
                  setT3Composition(
                    draftFromPlan(parsedLayout.plan, String(parsed.topText || ''), durationGuess),
                  );
                } else {
                  setT3Composition(legacyTextComposition({captions:{topText:parsed.topText,bottomText:parsed.bottomText,fontId:parsed.captionFontId,textColor:parsed.captionTextColor,topX:parsed.topOverlay?.x,topY:parsed.topOverlay?.y,bottomX:parsed.bottomOverlay?.x,bottomY:parsed.bottomOverlay?.y},hooks:parsed.hooks},Math.max(34,Math.round(((parsed.trimEnd??trimEnd)-(parsed.trimStart??trimStart))*1000)),savedAspect));
                }
              }
              if (typeof parsed.trimStart === "number") setTrimStart(parsed.trimStart);
              if (typeof parsed.trimEnd === "number") setTrimEnd(parsed.trimEnd);
              if ("selectedTrackId" in parsed) setSelectedTrackId(parsed.selectedTrackId && parsed.selectedTrackId !== "none" ? parsed.selectedTrackId : null);
              if (typeof parsed.topText==='string') setTopText(parsed.topText);
              if (typeof parsed.bottomText==='string') setBottomText(parsed.bottomText);
              if (parsed.topOverlay || parsed.bottomOverlay) {
                setTopOverlay(
                  overlayPctOrDefault(parsed.topOverlay?.x, parsed.topOverlay?.y, DEFAULT_TOP_CAPTION_PCT),
                );
                setBottomOverlay(
                  overlayPctOrDefault(
                    parsed.bottomOverlay?.x,
                    parsed.bottomOverlay?.y,
                    DEFAULT_BOTTOM_CAPTION_PCT,
                  ),
                );
              }
              if (parsed.memeCaptionStyle) setMemeCaptionStyle(parsed.memeCaptionStyle);
              if (parsed.captionFontId && CLIP_CAPTION_FONTS.some((f) => f.id === parsed.captionFontId)) {
                setCaptionFontId(parsed.captionFontId as ClipCaptionFontId);
              }
            } catch {
              /* ignore corrupt draft */
            }
          }
          const inheritedTags = item.selectedHashtags || item.hashtagSets?.[0];
          if (Array.isArray(inheritedTags) && inheritedTags.length) {
            setHashtags(
              inheritedTags
                .filter((h): h is string => typeof h === "string")
                .map((h) => (h.startsWith("#") ? h : `#${h}`)),
            );
          }
          suppressDirtyRef.current = true;
          specHydratedRef.current = true;setHydratedProjectId(id);
          // Allow form state to settle after hydrate before treating changes as edits.
          window.setTimeout(() => {
            if (!cancelled) suppressDirtyRef.current = false;
          }, 1800);
        }

        // Always load the original master for editing. Feed/detail use the polished
        // render by default once burn-in completes — without variant=master Studio
        // would show the burned MP4 and feel like edits "didn't apply" on re-open.
        // Same-origin gateway-proxy streams GCS after signed redirect (avoids browser CORS).
        const mediaUrl = buildGatewayProxyUrl(`/content/${id}/media?variant=master`);
        let lastErr: unknown;
        for (let attempt = 0; attempt < 4; attempt++) {
          if (cancelled) return;
          try {
            const res = await fetch(mediaUrl, { cache: "no-store" });
            if (!res.ok) throw new Error(`Media ${res.status}`);
            const blob = await res.blob();
            if (!blob || blob.size < 64) throw new Error("Media empty");
            objectUrl = URL.createObjectURL(blob);
            if (!cancelled) {setVideoSrc(objectUrl);setOriginalVideoSrc(objectUrl);masterVideoSrcRef.current=objectUrl;}
            lastErr = null;
            break;
          } catch (err) {
            lastErr = err;
            // confirm-upload / GCS may lag briefly after navigation
            await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          }
        }
        if (lastErr) throw lastErr;
      } catch (err) {
        console.warn("Clip media load failed", err);
        if (!cancelled) {
          toast.message("Preview unavailable", {
            description: "Upload may still be processing — trim uses fallback duration until media loads.",
          });
        }
      } finally {
        if (!cancelled) setVideoLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);

  // Auto-seed the day brief only for nxClip-generated / I2V clips.
  // Raw uploads stay empty until the user taps "Use brief" (load already strips inherited briefs).
  useEffect(() => {
    if (isUserUploadClip) return;
    if (!prompt && dueToday) {
      setPrompt(applyDuePrompt());
    }
  }, [dueToday, isUserUploadClip, prompt, applyDuePrompt]);

  // Simulated audio waveform data
  const waveformData = useRef(Array.from({ length: 100 }, () => 20 + Math.random() * 60)).current;

  const [markers, setMarkers] = useState<{ time: number; label: string }[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [isSuggestingTrim, setIsSuggestingTrim] = useState(false);
  const [suggestedTrim, setSuggestedTrim] = useState<{ start: number; end: number } | null>(null);
  const [scanningProgress, setScanningProgress] = useState(0);
  const [isReviewingTrim, setIsReviewingTrim] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [reviewProgress, setReviewProgress] = useState(0);
  const reviewIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const reviewAdvanceLockRef = useRef(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const socialCaption = composeSocialCaption({
    caption: description,
    title,
    hashtags,
  }).slice(0, 2000);

  /** Completed burn-in that matches current edits — Publish/Download unlock. */
  const renderReady =
    String(renderStatus || "").toLowerCase() === "completed" && !isDirty;

  /** Polish player shows the real burned MP4 (not CSS/live mix preview). */
  const [preferFinalPreview,setPreferFinalPreview]=useState(step==='polish');
  const showingFinalRender = Boolean(renderReady && renderPreviewSrc && (!isClipStudioV3 || preferFinalPreview)&&!previewOriginal);
  const previewReadOnly=showingFinalRender||previewOriginal;
  const sequenceClockRef=useRef(0);
  const updateSequenceClock=(seconds:number)=>{if(seconds<sequenceClockRef.current-0.05){soundOverlayFiredRef.current.clear();transitionFiredKeysRef.current.clear();for(const audio of soundOverlayAudiosRef.current.values())audio.pause();if(mixBgmRef.current)mixBgmRef.current.currentTime=seconds/editorVideo.speed;}sequenceClockRef.current=seconds;setCurrentTime(seconds);};
  const previewSequenceSources:PreviewSequenceSource[]=previewTimelineDraft?.sources??composeSources;
  const previewSequenceJoins=previewTimelineDraft?.transitions??composeTransitions;
  const stageTimelinePreview=useCallback((state:ManualTimeline|null)=>{
    timelineDraftRef.current=state;setPreviewTimelineDraft(state);
    if(state){setPreviewOriginal(false);setPreferFinalPreview(false);}
  },[]);
  const sequencePreview=useSequencePreview({pictureStyle:step==='trim'?{...previewFilterStyle,objectPosition:cropMode==='face'?'center 17.5%':'center'}:{objectPosition:cropMode==='face'?'center 17.5%':'center'},surfaceKey:step,enabled:Boolean(isClipStudioV3&&manualCompose&&importedPreviewRef.current&&previewSequenceSources.length>1&&!videoLoading&&hydratedProjectId===id&&!previewReadOnly),projectId:id,sources:previewSequenceSources,joins:previewSequenceJoins,speed:editorVideo.speed,video:videoRef,onClock:updateSequenceClock,onPlaying:setIsPlaying});
  const sequencePlaybackRef=useRef(sequencePreview);sequencePlaybackRef.current=sequencePreview;
  useLibraryMusicPreview({audio:mixBgmRef,music:libraryMusicProjection.music,readOnly:previewReadOnly,
    playing:()=>sequencePlaybackRef.current.active?sequencePlaybackRef.current.control.playing():Boolean(videoRef.current&&!videoRef.current.paused),
    positionMs:()=>sequencePlaybackRef.current.active?sequencePlaybackRef.current.control.position()/editorVideo.speed:Math.max(0,((videoRef.current?.currentTime??trimStart)-trimStart)/editorVideo.speed*1000),
    muted:isPreviewMuted||isMasterMuted||isMusicMuted,master:masterVolume});
  const activePreviewSrc=showingFinalRender?renderPreviewSrc:previewOriginal?originalVideoSrc:sequencePreview.active?sequencePreview.src??videoSrc:videoSrc;
  useEffect(()=>{if(sequencePreview.active)setDuration(sequencePreview.control.duration()/1000);},[sequencePreview.active,sequencePreview.control,previewSequenceSources,previewSequenceJoins]);
  const displayPreviewGeometry=clipPreviewGeometry(clipAspect,previewOriginal,originalMediaGeometry,originalVideoSrc);
  const displayPreviewRatio=displayPreviewGeometry.ratio;
  showingFinalRenderRef.current = previewReadOnly;

  useEffect(()=>{if(videoRef.current)videoRef.current.playbackRate=previewReadOnly?1:editorVideo.speed;},[editorVideo.speed,previewReadOnly,videoSrc,step]);

  const renderGateMessage =
    "Save & Render first so your latest edits are burned into the MP4. Then Publish or Download.";

  const clearRenderPreview = useCallback(() => {
    if (renderPreviewUrlRef.current) {
      URL.revokeObjectURL(renderPreviewUrlRef.current);
      renderPreviewUrlRef.current = null;
    }
    setRenderPreviewSrc(null);
    setRenderPreviewDuration(0);
  }, []);

  /** Fetch completed render into the polish preview player. */
  const loadRenderPreview = useCallback(async () => {
    if (!id) return;
    const mediaUrl = buildGatewayProxyUrl(
      `/content/${id}/media?variant=render&_=${Date.now()}`,
    );
    const res = await fetch(mediaUrl, { cache: "no-store" });
    if (!res.ok) throw new Error(`Render preview failed (${res.status})`);
    const blob = await res.blob();
    if (!blob || blob.size < 64) throw new Error("Render preview empty");
    const objectUrl = URL.createObjectURL(blob);
    if (renderPreviewUrlRef.current) {
      URL.revokeObjectURL(renderPreviewUrlRef.current);
    }
    renderPreviewUrlRef.current = objectUrl;
    setRenderPreviewSrc(objectUrl);
    setPreferFinalPreview(true);setPreviewOriginal(false);
    // Stop live mix — final MP4 already has BGM/captions burned in.
    mixBgmRef.current?.pause();
    const el = videoRef.current;
    if (el) {
      el.pause();
      setIsPlaying(false);
    }
  }, [id]);

  const openPublishPreview = () => {
    if (!id) {
      toast.error("No active clip ID found.");
      return;
    }
    if (isAlreadyPublished) {
      toast.error("Already published", {
        description: publishBlockedReason || undefined,
      });
      return;
    }
    if (!renderReady) {
      toast.error("Save & Render required", {
        description: renderGateMessage,
      });
      return;
    }
    setPublishPreviewOpen(true);
  };

  const scanHighlights = async () => {
    setIsScanning(true);
    setScanningProgress(0);

    // Simulated scanning progress
    const progressInterval = setInterval(() => {
      setScanningProgress(prev => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          return 100;
        }
        return prev + 2;
      });
    }, 50);

    try {
      if (!id) throw new Error("Missing clip id");
      const mediaDur =
        videoRef.current && Number.isFinite(videoRef.current.duration) && videoRef.current.duration > 0
          ? videoRef.current.duration
          : DURATION;
      const dur = Math.max(0.5, mediaDur);
      const res = await contentApi.suggestClipTimeline(id, {
        kind: "highlights",
        durationSec: dur,
      });
      const fromApi = Array.isArray(res.highlights)
        ? res.highlights.map((m) => ({
            time: Number(m.time),
            label: String(m.label || "peak"),
          }))
        : [];
      const inRange = markersInDuration(fromApi, dur);
      const next = inRange.length > 0 ? inRange : heuristicHighlightMarkers(dur);
      setMarkers(next);
      toast.success(
        t("clip_editor.trim.scan_found", {
          count: next.length,
          defaultValue: "Marked {{count}} highlight beats on the timeline",
        }),
        {
          description: t("clip_editor.trim.scan_found_hint", {
            defaultValue: "Hook = start, peak = keep, close = end. Handles snap to these marks.",
          }),
        },
      );
    } catch (error) {
      console.error("Error scanning highlights:", error);
      const mediaDur =
        videoRef.current && Number.isFinite(videoRef.current.duration) && videoRef.current.duration > 0
          ? videoRef.current.duration
          : DURATION;
      const fallback = heuristicHighlightMarkers(Math.max(0.5, mediaDur));
      setMarkers(fallback);
      toast.error("Highlight scan failed", {
        description: formatClipApiError(error, t("clip_editor.trim.scan_fallback", { defaultValue: "Placed generic beats on this clip so you can still trim." })),
      });
    } finally {
      clearInterval(progressInterval);
      setScanningProgress(100);
      setTimeout(() => {
        setIsScanning(false);
        setScanningProgress(0);
      }, 500);
    }
  };

  const suggestSmartTrim = async () => {
    setIsSuggestingTrim(true);
    setScanningProgress(0);

    // Simulated scanning progress
    const progressInterval = setInterval(() => {
      setScanningProgress(prev => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          return 100;
        }
        return prev + 5;
      });
    }, 50);

    try {
      if (!id) throw new Error("Missing clip id");
      const res = await contentApi.suggestClipTimeline(id, {
        kind: "smart_trim",
        durationSec: DURATION,
      });
      if (res.smartTrim && typeof res.smartTrim.start === "number" && typeof res.smartTrim.end === "number") {
          setSuggestedTrim({
          start: Math.max(0, Math.min(DURATION, res.smartTrim.start)),
          end: Math.max(res.smartTrim.start + 1, Math.min(DURATION, res.smartTrim.end)),
          });
      }
    } catch (error) {
      console.error("Error suggesting smart trim:", error);
      toast.error("Smart trim failed", {
        description: formatClipApiError(error, "Try adjusting handles manually."),
      });
    } finally {
      clearInterval(progressInterval);
      setScanningProgress(100);
      setTimeout(() => {
        setIsSuggestingTrim(false);
        setScanningProgress(0);
      }, 500);
    }
  };

  const formatTime = useCallback((seconds: number) => {
    const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
    const total = Math.round(safe);
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins}:${String(secs).padStart(2, "0")}`;
  }, []);

  const formatSpan = useCallback((start: number, end: number) => {
    const from = Math.max(0, Math.round(Number.isFinite(start) ? start : 0));
    const to = Math.max(from, Math.round(Number.isFinite(end) ? end : 0));
    return formatTime(to - from);
  }, [formatTime]);

  const seekVideo = useCallback((time: number) => {
    if(sequencePlaybackRef.current.active){sequencePlaybackRef.current.control.seek(time*1000);return;}
    const el = videoRef.current;
    const clamped = Math.max(0, Math.min(DURATION, time));
    setCurrentTime(clamped);
    if (el && Number.isFinite(clamped)) {
      el.currentTime = clamped;
    }
  }, [DURATION]);

  const clearMixBgm = useCallback(() => {
    const bgm = mixBgmRef.current;
    mixBgmTrackIdRef.current = null;
    if (!bgm) return;
    bgm.pause();
    bgm.muted = true;
    bgm.volume = 0;
    bgm.removeAttribute("src");
    try {
      bgm.load();
    } catch {
      /* ignore */
    }
  }, []);

  const stopSoundOverlays = useCallback(() => {
    for (const audio of soundOverlayAudiosRef.current.values()) {
      audio.pause();
      try {
        audio.currentTime = 0;
      } catch {
        /* ignore */
      }
    }
    soundOverlayFiredRef.current.clear();
  }, []);

  /** Schedule commentary/Foley against the main video; ignore Original mute. */
  const syncSoundOverlays = useCallback(
    (playheadSec: number, playing: boolean) => {
      if (showingFinalRenderRef.current || !soundOverlayClips.length) {
        stopSoundOverlays();
        return;
      }
      const master = isPreviewMuted || isMasterMuted ? 0 : masterVolume;
      if (master <= 0) {
        for (const audio of soundOverlayAudiosRef.current.values()) {
          audio.volume = 0;
          audio.pause();
        }
        return;
      }
      if (!playing) {
        for (const audio of soundOverlayAudiosRef.current.values()) {
          audio.pause();
        }
        return;
      }
      const keepMs = Math.max(0, (playheadSec - trimStart) * 1000 / editorVideo.speed);
      const activeIds = new Set<string>();
      for (const clip of soundOverlayClips) {
        let audio = soundOverlayAudiosRef.current.get(clip.id);
        if (!audio) {
          audio = new Audio();
          audio.preload = "auto";
          soundOverlayAudiosRef.current.set(clip.id, audio);
        }
        setPreviewAudioSource(audio,clip.url);
        audio.loop=clip.type==='ambience';
        // Prefer decoded duration for voice so short/stale EDL endMs cannot mute the tail.
        const mediaDurationSec =
          Number.isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : null;
        if (
          !isOverlayActiveAtKeepMs(
            {
              id: clip.id,
              startMs: clip.startMs,
              endMs: clip.endMs,
              type: clip.type,
              mediaDurationSec,
            },
            keepMs,
          )
        ) {
          continue;
        }
        activeIds.add(clip.id);
        audio.volume = Math.min(1, clip.gain * master * clipAudioEnvelope(clip,keepMs,mediaDurationSec));
        const needsStart =
          !soundOverlayFiredRef.current.has(clip.id) || audio.paused;
        if (!needsStart) continue;
        if(clip.type!=='ambience'&&audio.ended && soundOverlayFiredRef.current.has(clip.id))continue;
        const offsetSec = (clip.type==='voice'?0:(clip.sourceInMs??0)/1000)+voiceOverlayStartOffsetSec(clip.startMs,keepMs,!soundOverlayFiredRef.current.has(clip.id));
        try {
          audio.currentTime = clip.type==='ambience'&&mediaDurationSec?offsetSec%mediaDurationSec:offsetSec;
        } catch {
          /* ignore seek race */
        }
        soundOverlayFiredRef.current.add(clip.id);
        void audio.play().catch(() => {
          soundOverlayFiredRef.current.delete(clip.id);
        });
      }
      for (const [id, audio] of soundOverlayAudiosRef.current) {
        if (activeIds.has(id)) continue;
        if (!audio.paused) audio.pause();
        soundOverlayFiredRef.current.delete(id);
      }
    },
    [
      soundOverlayClips,
      isPreviewMuted,
      isMasterMuted,
      masterVolume,
      trimStart,
      editorVideo.speed,
      stopSoundOverlays,
    ],
  );

  // Preload every accepted voice before its event instead of loading only on the first active tick.
  useEffect(()=>{const wanted=new Set(soundOverlayClips.map(c=>c.id));for(const clip of soundOverlayClips){let audio=soundOverlayAudiosRef.current.get(clip.id);if(!audio){audio=new Audio();audio.preload='auto';soundOverlayAudiosRef.current.set(clip.id,audio);}if(setPreviewAudioSource(audio,clip.url))audio.load();}for(const [id,audio]of soundOverlayAudiosRef.current){if(!wanted.has(id)){audio.pause();audio.removeAttribute('src');soundOverlayAudiosRef.current.delete(id);}}},[soundOverlayClips]);
  // timeupdate can be ~250ms apart; use video playback frames for all overlay starts.
  useEffect(()=>{let frame=0;const tick=()=>{const video=videoRef.current;if(video&&!video.paused)syncSoundOverlays(sequencePlaybackRef.current.active?sequencePlaybackRef.current.control.position()/1000:video.currentTime,true);frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);return ()=>cancelAnimationFrame(frame);},[syncSoundOverlays]);
  useEffect(() => () => stopSoundOverlays(), [stopSoundOverlays]);

  useEffect(() => {
    if (showingFinalRender) stopSoundOverlays();
  }, [showingFinalRender, stopSoundOverlays]);

  const applyPreviewMix = useCallback(() => {
    const gains=clipPreviewGains({rendered:previewReadOnly,previewMuted:isPreviewMuted,master:masterVolume,clip:clipVolume,music:musicVolume,masterMuted:isMasterMuted,clipMuted:isClipMuted,musicMuted:isMusicMuted,hasMusic:Boolean(selectedTrackId)&&!storyMusicLayers});
    const {master,music,musicOn}=gains;
    const original=(persistedSoundDesign?.audioEdl??[]).find(raw=>raw&&typeof raw==='object'&&(raw as {type?:string}).type==='original') as {id:string;startMs:number;endMs?:number;gainEnvelope?:Array<{startMs:number;endMs:number;gain:number}>}|undefined;
    const keepMs=sequencePlaybackRef.current.active?sequencePlaybackRef.current.control.position()/editorVideo.speed:Math.max(0,((videoRef.current?.currentTime??trimStart)-trimStart)/editorVideo.speed*1000);
    const automation=!previewReadOnly&&original?clipAudioEnvelope({...original,type:'original',duckWindows:clipDuckingWindows(persistedSoundDesign?.audioEdl??[],'original',persistedSoundDesign?.audioStoryPlan?.mix?.duckingRules)},keepMs):1;
    const clip=gains.clip*automation;
    const usedGraph = setMixPreviewGains({ master, clip, music, musicOn });
    const el = videoRef.current;
    const bgm = mixBgmRef.current;
    if (el) {
      el.volume = usedGraph ? 1 : Math.max(0, Math.min(1, master * clip));
      // Original mute only silences the video bed — commentary/Foley overlays stay up.
      el.muted = clip === 0 || master === 0;
    }
    if (bgm) {
      const musicFrame=libraryMusicProjection.music?libraryMusicFrame(libraryMusicProjection.music,sequencePlaybackRef.current.active?sequencePlaybackRef.current.control.position()/editorVideo.speed:Math.max(0,((el?.currentTime??trimStart)-trimStart)/editorVideo.speed*1000)):null;
      if (!musicOn || musicFrame&&!musicFrame.active) {
        bgm.pause();
        bgm.muted = true;
        bgm.volume = 0;
      } else {
        // BGM is element-routed (not Web Audio) so CORS CDNs stay audible.
        bgm.volume = Math.max(0, Math.min(1, music * master*(musicFrame?.fade??1)));
        bgm.muted = music === 0 || master === 0;
      }
    }
    if (el) {
      syncSoundOverlays(sequencePlaybackRef.current.active?sequencePlaybackRef.current.control.position()/1000:el.currentTime || 0, !el.paused);
    }
  }, [
    clipVolume,
    isClipMuted,
    masterVolume,
    isMasterMuted,
    musicVolume,
    isMusicMuted,
    selectedTrackId,storyMusicLayers,persistedSoundDesign,
    isPreviewMuted,
    showingFinalRender,previewOriginal,
    syncSoundOverlays,
    libraryMusicProjection.music,trimStart,editorVideo.speed,
  ]);

  // Coach mode / Audio picker changed the track — swap the underlay immediately.
  useEffect(() => {
    const bgm = mixBgmRef.current;
    if (!bgm) return;
    if (!selectedTrackId) {
      clearMixBgm();
      return;
    }
    const track = TRACKS.find((t) => t.id === selectedTrackId);
    if (!track) return;
    if (mixBgmTrackIdRef.current === selectedTrackId) {
      applyPreviewMix();
      return;
    }
    bgm.src = track.url;
    mixBgmTrackIdRef.current = selectedTrackId;
    bgm.currentTime = 0;
    applyPreviewMix();
    const videoPlaying = Boolean(videoRef.current && !videoRef.current.paused);
    if (videoPlaying) {
      void bgm.play().catch(() => {});
    }
  }, [selectedTrackId, applyPreviewMix, clearMixBgm]);

  const joinToFlash = useCallback((join?: string) => {
    const j = String(join || "flash").toLowerCase();
    if (j === "none") return null;
    if (j === "cut") return { type: "cut", caption: "Cut" };
    if (j === "crossfade" || j === "fade") return { type: "crossfade", caption: "Fade" };
    if (j === "fade_in") return { type: "fade_in", caption: "Fade in" };
    if (j === "fade_out") return { type: "fade_out", caption: "Fade out" };
    if (j === "dissolve") return { type: "dissolve", caption: "Dissolve" };
    if (j === "split") return { type: "split", caption: "Split" };
    if (j === "wipe") return { type: "wipe", caption: "Wipe" };
    if (j === "slide") return { type: "slide", caption: "Slide" };
    if (j === "zoom") return { type: "zoom", caption: "Zoom" };
    if (j === "circle") return { type: "circle", caption: "Circle" };
    if (j === "flash") return { type: "flash", caption: "Flash" };
    return { type: j, caption: j.replace(/_/g, " ") };
  }, []);

  /** Coach: play one keep-range so the user can audition that cut. */
  const previewCoachSegment = useCallback(
    (startSec: number, endSec: number) => {
      const el = videoRef.current;
      if (!el) return;
      const start = Math.max(0, Math.min(DURATION, startSec));
      const end = Math.max(start + 0.35, Math.min(DURATION, endSec));
      coachStitchPlayRef.current = false;
      el.currentTime = start;
      setCurrentTime(start);
      const onTime = () => {
        if (el.currentTime >= end - 0.05) {
          el.pause();
          setIsPlaying(false);
          mixBgmRef.current?.pause();
          el.removeEventListener("timeupdate", onTime);
        }
      };
      el.removeEventListener("timeupdate", onTime);
      el.addEventListener("timeupdate", onTime);
      applyPreviewMix();
      void el
        .play()
        .then(() => {
          setIsPlaying(true);
          const bgm = mixBgmRef.current;
          const track = TRACKS.find((t) => t.id === selectedTrackId);
          if (bgm && track && selectedTrackId) {
            if (mixBgmTrackIdRef.current !== selectedTrackId) {
              bgm.src = track.url;
              mixBgmTrackIdRef.current = selectedTrackId;
              bgm.currentTime = 0;
            }
            void bgm.play().catch(() => {});
          }
        })
        .catch(() => setIsPlaying(false));
    },
    [DURATION, applyPreviewMix, selectedTrackId],
  );

  /** Coach: play checked moments in order (skip gaps) — preview before Download. */
  const previewCoachStitch = useCallback(() => {
    const el = videoRef.current;
    const cuts = coachTextCuts;
    if (!el || !cuts?.length) {
      toast.message("Analyze first", {
        description: "Moments appear here after AI Coach Analyze.",
      });
      return;
    }
    coachStitchPlayRef.current = true;
    coachStitchIndexRef.current = 0;
    const first = cuts[0]!;
    el.currentTime = first.start;
    setCurrentTime(first.start);
    applyPreviewMix();
    void el
      .play()
      .then(() => {
        setIsPlaying(true);
        const bgm = mixBgmRef.current;
        const track = TRACKS.find((t) => t.id === selectedTrackId);
        if (bgm && track && selectedTrackId) {
          if (mixBgmTrackIdRef.current !== selectedTrackId) {
            bgm.src = track.url;
            mixBgmTrackIdRef.current = selectedTrackId;
            bgm.currentTime = 0;
          }
          void bgm.play().catch(() => {});
        }
        toast.message("Previewing final edit", {
          description: `${cuts.length} moment${cuts.length === 1 ? "" : "s"} in order — gaps are skipped.`,
        });
      })
      .catch(() => setIsPlaying(false));
  }, [coachTextCuts, applyPreviewMix, selectedTrackId]);

  /** Coach: audition selected BGM under the current clip window. */
  const previewCoachBgm = useCallback(() => {
    const track = TRACKS.find((t) => t.id === selectedTrackId);
    const bgm = mixBgmRef.current;
    if (!selectedTrackId || !track || !bgm) {
      toast.message("No BGM selected yet — run Analyze first");
      return;
    }
    if (mixBgmTrackIdRef.current !== selectedTrackId) {
      bgm.src = track.url;
      mixBgmTrackIdRef.current = selectedTrackId;
      bgm.currentTime = 0;
    }
    applyPreviewMix();
    void bgm.play().catch(() => {});
    const el = videoRef.current;
    if (el && el.paused) {
      void el
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    }
    toast.message(`Playing ${track.title}`, {
      description: "BGM under your clip. Cut SFX only appear after Render.",
    });
  }, [selectedTrackId, applyPreviewMix]);

  const togglePlayback = useCallback(async () => {
    musicAuditionRef.current?.stop();
    const sequence=sequencePlaybackRef.current;
    if(sequence.active){sequence.control.toggle();applyPreviewMix();const bgm=mixBgmRef.current,track=TRACKS.find(t=>t.id===selectedTrackId);if(sequence.control.playing()&&bgm&&track){if(mixBgmTrackIdRef.current!==selectedTrackId){bgm.src=track.url;mixBgmTrackIdRef.current=selectedTrackId;}bgm.currentTime=sequence.control.position()/1000/editorVideo.speed;void bgm.play().catch(()=>{});}else bgm?.pause();return;}
    const el = videoRef.current;
    const start = finalTrim?.start ?? trimStart;
    const end = finalTrim?.end ?? trimEnd;
    if (!el) {
      setIsPlaying((prev) => !prev);
      return;
    }
    try {
      if (el.paused) {
        musicAuditionRef.current?.stop();

        // Final burned MP4: play as-is (trim/BGM/captions already in file).
        if (showingFinalRenderRef.current) {
          coachStitchPlayRef.current = false;
          mixBgmRef.current?.pause();
          clearMixBgm();
          if (el.currentTime >= Math.max(0.05, (el.duration || 0) - 0.08)) {
            el.currentTime = 0;
            setCurrentTime(0);
          }
          applyPreviewMix();
          await el.play();
          setIsPlaying(true);
          return;
        }

        if (coachTextCuts?.length) {
          coachStitchPlayRef.current = true;
          const t = el.currentTime;
          let idx = coachTextCuts.findIndex((c) => t >= c.start - 0.05 && t < c.end - 0.05);
          if (idx < 0) idx = 0;
          coachStitchIndexRef.current = idx;
          const cut = coachTextCuts[idx]!;
          if (t < cut.start || t >= cut.end) {
            el.currentTime = cut.start;
            setCurrentTime(cut.start);
          }
        } else {
          coachStitchPlayRef.current = false;
          if (el.currentTime < start || el.currentTime >= end) {
            el.currentTime = start;
            setCurrentTime(start);
          }
        }
        applyPreviewMix();
        await el.play();
        setIsPlaying(true);
        const bgm = mixBgmRef.current;
        const track = TRACKS.find((t) => t.id === selectedTrackId);
        if (bgm && track && selectedTrackId) {
          if (mixBgmTrackIdRef.current !== selectedTrackId) {
            bgm.src = track.url;
            mixBgmTrackIdRef.current = selectedTrackId;
            bgm.currentTime = 0;
          }
          applyPreviewMix();
          void bgm.play().catch(() => {});
        } else {
          clearMixBgm();
          setMixPreviewGains({
            master: isMasterMuted ? 0 : masterVolume,
            clip: isClipMuted ? 0 : clipVolume,
            music: 0,
            musicOn: false,
          });
        }
      } else {
        el.pause();
        setIsPlaying(false);
        mixBgmRef.current?.pause();
      }
    } catch (err) {
      console.warn("Playback failed", err);
      setIsPlaying(false);
      mixBgmRef.current?.pause();
      const message =
        err instanceof DOMException
          ? err.message
          : err instanceof Error
            ? err.message
            : "Playback could not start";
      toast.error("Preview could not play", {
        description: message || "Check that clip media loaded, then try again.",
      });
    }
  }, [
    trimStart,
    trimEnd,
    finalTrim,
    coachTextCuts,
    editorVideo.speed,
    selectedTrackId,
    isMasterMuted,
    isClipMuted,
    isMusicMuted,
    masterVolume,
    clipVolume,
    applyPreviewMix,
    clearMixBgm,
  ]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Focused controls own their keys; never seek underneath a transition control.
      if (e.defaultPrevented || (e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,[contenteditable="true"],[data-timeline-layer],[role="dialog"]'))) {
        return;
      }

      switch (e.key.toLowerCase()) {
        case " ":
          e.preventDefault();
          void togglePlayback();
          break;
        case "arrowleft":
          e.preventDefault();
          seekVideo(currentTime - 5);
          break;
        case "arrowright":
          e.preventDefault();
          seekVideo(currentTime + 5);
          break;
        case "arrowup":
          e.preventDefault();
          setClipVolume(prev => Math.min(1, prev + 0.1));
          setIsClipMuted(false);
          break;
        case "arrowdown":
          e.preventDefault();
          setClipVolume(prev => Math.max(0, prev - 0.1));
          break;
        case "m":
          e.preventDefault();
          if(isClipStudioV3)setIsPreviewMuted(prev=>!prev);else setIsClipMuted(prev => !prev);
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [DURATION, currentTime, seekVideo, togglePlayback]);

  // Drive playhead from the real video element (no fake clock when media is loaded).
  useEffect(() => {
    if (videoSrc) return;
    let interval: NodeJS.Timeout;
    if (isPlaying) {
      interval = setInterval(() => {
        setCurrentTime(prev => {
          const next = prev + 0.1;
          if (next > trimEnd || next < trimStart) return trimStart;
          return next;
        });
      }, 100);
    }
    return () => clearInterval(interval);
  }, [isPlaying, trimStart, trimEnd, videoSrc]);

  // Keep <video> + mix BGM volume in sync with editor controls (Web Audio hub carries master).
  useEffect(() => {
    applyPreviewMix();
  }, [applyPreviewMix, videoSrc,renderPreviewSrc,step]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent | TouchEvent) => {
      if (!isDragging || !timelineRef.current) return;
      const rect = timelineRef.current.getBoundingClientRect();
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      let newTime = Math.max(0, Math.min(DURATION, ((clientX - rect.left) / rect.width) * DURATION));

      // Snapping logic
      const nearestMarker = markers.find(m => Math.abs(m.time - newTime) < (DURATION / rect.width) * 15); // 15px snap zone
      if (nearestMarker !== undefined) {
        newTime = nearestMarker.time;
      }

      if (isDragging === "start") {
        if (newTime < trimEnd - 1) setTrimStart(newTime);
      } else if (isDragging === "end") {
        if (newTime > trimStart + 1) setTrimEnd(newTime);
      } else if (isDragging === "playhead") {
        seekVideo(newTime);
      }
    };

    const handleMouseUp = () => setIsDragging(null);

    if (isDragging) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
      window.addEventListener("touchmove", handleMouseMove, { passive: false });
      window.addEventListener("touchend", handleMouseUp);
    }
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("touchmove", handleMouseMove);
      window.removeEventListener("touchend", handleMouseUp);
    };
  }, [isDragging, trimStart, trimEnd, DURATION, markers, seekVideo]);

  const stopAllPreviewPlayback = useCallback(() => {
    if(sequencePlaybackRef.current.active)sequencePlaybackRef.current.control.pause();
    previewPlaybackGenRef.current += 1;
    reviewAdvanceLockRef.current = true;
    isReviewingTrimRef.current = false;
    coachStitchPlayRef.current = false;
    if (reviewIntervalRef.current) {
      clearInterval(reviewIntervalRef.current);
      reviewIntervalRef.current = null;
    }
    const el = videoRef.current;
    if (el) {
      el.pause();
      el.muted = true;
    }
    const bgm = mixBgmRef.current;
    if (bgm) {
      bgm.pause();
      bgm.currentTime = 0;
    }
    setIsPlaying(false);
    setIsReviewingTrim(false);
  }, []);

  const startPolishing = async () => {
    if(searchParams.get('manual')==='1') {
      stopAllPreviewPlayback();
      try{if(id)await saveEditorDraft(id,buildClipEditSpec());mergeSearchParams({step:'polish'});}
      catch(error){toast.error(error instanceof Error?error.message:'Could not save the clip');}
      return;
    }
    if (polishBusyRef.current) return;
    polishBusyRef.current = true;
    stopAllPreviewPlayback();
    const runId = ++polishRunIdRef.current;
    const still = () => polishRunIdRef.current === runId;
    isReviewingTrimRef.current = false;
    setIsReviewingTrim(false);
    setIsPolishing(true);
    setPolishStep(0);
    setPolishProgress(4);
    setPolishStepNotes(["", "", ""]);

    const setNote = (index: number, note: string) => {
      setPolishStepNotes((prev) => {
        const next = [...prev];
        next[index] = note;
        return next;
      });
    };

    try {
      if (!still()) return;

      // Read server draft FIRST so resume can skip Whisper/captions before any trim save.
      let existingTranscript = (transcriptPreview || "").trim();
      let hasTranscriptWords = false;
      let serverHashtags: string[] = [];
      let serverCaption = "";
      let serverRenderStatus = "";
      let polishPrepCompleted = false;
      let serverTopText = "";
      let serverHookCount = 0;
      let serverTransitionCount = 0;
      if (id) {
        try {
          const latest = await contentApi.getOwnedContentById(id, {
            suppressErrorLog: true,
          });
          if (!still()) return;
          serverRenderStatus = String(latest.renderStatus || "");
          const spec = latest.clipEditSpec;
          const extras =
            spec?.extras && typeof spec.extras === "object"
              ? (spec.extras as Record<string, unknown>)
              : {};
          polishPrepCompleted = extras.polishPrepCompleted === true;
          if (typeof spec?.transcript === "string" && spec.transcript.trim()) {
            existingTranscript = spec.transcript.trim();
            setTranscriptPreview(existingTranscript);
          }
          hasTranscriptWords = Array.isArray(spec?.transcriptWords) && spec.transcriptWords.length > 0;
          serverTopText = String(spec?.captions?.topText || "").trim();
          serverHookCount = Array.isArray(spec?.hooks) ? spec.hooks.length : 0;
          serverTransitionCount = Array.isArray(extras.transitions)
            ? (extras.transitions as unknown[]).length
            : 0;
          const tags =
            latest.selectedHashtags ||
            latest.hashtagSets?.[0] ||
            (Array.isArray(extras.hashtags) ? extras.hashtags : []);
          if (Array.isArray(tags)) {
            serverHashtags = tags
              .filter((t): t is string => typeof t === "string" && Boolean(t.trim()))
              .map((t) => (t.startsWith("#") ? t : `#${t}`));
          }
          serverCaption = String(
            latest.selectedCaption ||
              latest.captions?.[0] ||
              latest.description ||
              spec?.description ||
              "",
          ).trim();
        } catch {
          /* continue with local state */
        }
      }

      try {
        if (id) {
          await saveEditorDraft(id, buildClipEditSpec());
        }
      } catch (err) {
        toast.error("Could not save trim", {
          description: formatClipApiError(err, "Fix trim and try again."),
        });
        setIsPolishing(false);
        polishBusyRef.current = false;
        return;
      }
      if (!still()) return;

      const hasTranscript = Boolean(existingTranscript) || hasTranscriptWords;
      const hasCopy =
        Boolean(description.trim() || serverCaption) ||
        Boolean(hashtags.length || serverHashtags.length);
      const hasHook =
        Boolean(topText.trim() || serverTopText) ||
        hooks.some((h) => Boolean(h?.text?.trim())) ||
        serverHookCount > 0 ||
        coachViralApplied;
      const hasTransitions =
        appliedTransitions.length > 0 || serverTransitionCount > 0 || coachViralApplied;
      const renderCompleted =
        String(serverRenderStatus).toLowerCase() === "completed";
      // Prior polish may have wiped transcript via trim autosave — social copy,
      // hooks, or a completed render are enough to skip the full pipeline.
      const polishAlreadyDone =
        polishPrepCompleted ||
        hasCopy ||
        renderCompleted ||
        (hasTranscript && (hasHook || hasTransitions));

      // Fast path: returning draft — skip Whisper/captions/effects regeneration.
      if (polishAlreadyDone) {
        setPolishStep(0);
        setNote(0, t("clip_editor.overlays.steps.transcribing_done", { defaultValue: "Transcript ready" }));
        setPolishProgress(40);
        setPolishStep(1);
        setNote(1, t("clip_editor.overlays.steps.captions_done", { defaultValue: "Caption and hashtags drafted" }));
        autoCaptionRanRef.current = true;
        if (serverHashtags.length && !hashtags.length) {
          setHashtags(
            serverHashtags.map((t) => (String(t).startsWith("#") ? String(t) : `#${t}`)),
          );
        }
        if (!description.trim() && serverCaption) {
          const tags = serverCaption.match(/#[\p{L}\p{N}_]+/gu) ?? [];
          const cleaned = serverCaption
            .replace(/#[\p{L}\p{N}_]+/gu, " ")
            .replace(/[ \t]+\n/g, "\n")
            .replace(/\n{3,}/g, "\n\n")
            .replace(/[ \t]{2,}/g, " ")
            .trim();
          setDescription(cleaned);
          if (tags.length && !hashtags.length && !serverHashtags.length) {
            setHashtags(tags.slice(0, 12));
          }
        }
        setPolishProgress(80);
        setPolishStep(2);
        setNote(2, t("clip_editor.overlays.steps.effects_done", { defaultValue: "Hooks and transition beats ready" }));
        await waitAtLeast(Date.now(), 450);
        if (!still()) return;
        setPolishProgress(100);
        setPolishStep(3);
        if (renderCompleted) {
          setIsDirty(false);
        }
        if (id && !polishPrepCompleted) {
          const base = buildClipEditSpec();
          void saveEditorDraft(id, {
              ...base,
              extras: { ...(base.extras || {}), polishPrepCompleted: true },
            })
            .catch(() => undefined);
        }
        mergeSearchParams({ step: "polish" });
        return;
      }

      setPolishProgress(10);
      setNote(0, t("clip_editor.overlays.steps.transcribing_queued", { defaultValue: "Queued speech-to-text…" }));

      if (id) {
        const transcribeStarted = Date.now();
        try {
          // Skip Whisper when copy/hooks already prove a prior polish (transcript may be gone).
          if (hasTranscript || hasCopy || hasHook || polishPrepCompleted) {
            setNote(
              0,
              t("clip_editor.overlays.steps.transcribing_done", { defaultValue: "Transcript ready" }),
            );
          } else {
            await contentApi.transcribeClip(id);
            const transcript = await waitForClipTranscript(
              () => contentApi.getOwnedContentById(id, { suppressErrorLog: true }),
              {
                attempts: 12,
                delayMs: 2000,
                isCancelled: () => !still(),
                onTick: (attempt, attempts) => {
                  setPolishProgress(10 + Math.round((attempt / Math.max(1, attempts)) * 28));
                  setNote(
                    0,
                    t("clip_editor.overlays.steps.transcribing_wait", {
                      defaultValue: "Listening for words… {{attempt}}/{{attempts}}",
                      attempt: attempt + 1,
                      attempts,
                    }),
                  );
                },
              },
            );
            if (!still()) return;
            if (transcript != null) {
              setTranscriptPreview(transcript);
              setNote(
                0,
                transcript.trim()
                  ? t("clip_editor.overlays.steps.transcribing_done", { defaultValue: "Transcript ready" })
                  : t("clip_editor.overlays.steps.transcribing_empty", { defaultValue: "No speech detected — continuing" }),
              );
            } else {
              setNote(
                0,
                t("clip_editor.overlays.steps.transcribing_slow", {
                  defaultValue: "Still processing — you can transcribe again on Captions",
                }),
              );
            }
          }
        } catch (err) {
          setNote(0, formatClipApiError(err, t("clip_editor.overlays.steps.transcribing_fail", { defaultValue: "Transcription skipped" })));
        }
        await waitAtLeast(transcribeStarted, 700);
      }

      if (!still()) return;
      setPolishStep(1);
      setPolishProgress(42);
      setNote(1, t("clip_editor.overlays.steps.generating_captions_sub"));
      const captionStarted = Date.now();
      if (hasCopy) {
        autoCaptionRanRef.current = true;
        if (serverHashtags.length && !hashtags.length) {
          setHashtags(
            serverHashtags.map((t) => (String(t).startsWith("#") ? String(t) : `#${t}`)),
          );
        }
        if (!description.trim() && serverCaption) {
          const tags = serverCaption.match(/#[\p{L}\p{N}_]+/gu) ?? [];
          const cleaned = serverCaption
            .replace(/#[\p{L}\p{N}_]+/gu, " ")
            .replace(/[ \t]+\n/g, "\n")
            .replace(/\n{3,}/g, "\n\n")
            .replace(/[ \t]{2,}/g, " ")
            .trim();
          setDescription(cleaned);
          if (tags.length && !hashtags.length && !serverHashtags.length) {
            setHashtags(tags.slice(0, 12));
          }
        }
        setNote(1, t("clip_editor.overlays.steps.captions_done", { defaultValue: "Caption and hashtags drafted" }));
      } else {
        await generateAICaption({ silent: true });
        autoCaptionRanRef.current = true;
        setNote(1, t("clip_editor.overlays.steps.captions_done", { defaultValue: "Caption and hashtags drafted" }));
      }
      await waitAtLeast(captionStarted, 700);
      if (!still()) return;

      setPolishStep(2);
      setPolishProgress(72);
      setNote(2, t("clip_editor.overlays.steps.suggesting_effects_sub"));
      const effectsStarted = Date.now();
      if (id) {
        try {
          await saveEditorDraft(id, buildClipEditSpec());
          // Coach / prior edit already set the active hook — do not auto-overwrite it.
          // Still fetch alternatives into hookOptions when empty so Details can offer picks.
          const existingHook =
            topText.trim() ||
            serverTopText ||
            hooks.find((h) => Boolean(h?.text?.trim()))?.text?.trim() ||
            "";
          if (existingHook) {
            if (still() && (!hooks.length || !hooks[0]?.text?.trim())) {
              setHooks([
                {
                  text: existingHook.slice(0, 80),
                  startMs: Math.round((finalTrim?.start ?? trimStart) * 1000),
                  durationMs: 2800,
                  styleId: memeCaptionStyle,
                },
              ]);
            }
            if (still() && hookOptions.length < 3) {
              try {
                const hooksRes = await contentApi.generateClipHooks(id);
                if (still() && hooksRes.hooks?.length) {
                  setHookOptions(hooksRes.hooks);
                }
              } catch {
                /* optional alternatives */
              }
            }
          } else if (!hasHook) {
            const hooksRes = await contentApi.generateClipHooks(id);
            if (still() && hooksRes.hooks?.length) {
              setHookOptions(hooksRes.hooks);
              const first = hooksRes.hooks[0];
              if (first?.text?.trim()) {
                setTopText(first.text.trim().slice(0, 50));
                setHooks([first]);
                setSelectedHookOptionIndex(0);
              }
            }
          }
        } catch {
          /* hooks stay empty — user can retry on polish */
        }
        if (!still()) return;
        // Do not replace Coach cut joins with Enhance timeline suggestions after Viral Apply.
        if (!coachViralApplied && !hasTransitions) {
          try {
            await generateTransitionSuggestions();
          } catch {
            /* transitions optional */
          }
        }
      }
      await waitAtLeast(effectsStarted, 700);
      if (!still()) return;
      setNote(2, t("clip_editor.overlays.steps.effects_done", { defaultValue: "Hooks and transition beats ready" }));
      setPolishProgress(100);
      setPolishStep(3);

      // Mark prep done so Creator Hub â†’ Next never re-runs Whisper/captions.
      if (id) {
        const base = buildClipEditSpec();
        void saveEditorDraft(id, {
            ...base,
            extras: { ...(base.extras || {}), polishPrepCompleted: true },
          })
          .catch(() => undefined);
      }

      mergeSearchParams({ step: "polish" });
    } catch (err) {
      if (!still()) return;
      toast.error("Could not start polish", {
        description: formatClipApiError(err, "Trim is saved — open Polish & Publish to continue."),
      });
      mergeSearchParams({ step: "polish" });
    } finally {
      if (still()) {
        setIsPolishing(false);
        polishBusyRef.current = false;
        // Restore mute so Polish play uses normal mix (clip + BGM).
        if (videoRef.current) videoRef.current.muted = false;
        applyPreviewMix();
      }
    }
  };

  /** Next: Polish — silent handoff (no trim-review audio under the progress overlay). */
  const handleApplyTrim = () => {
    setFinalTrim({ start: trimStart, end: trimEnd });
    stopAllPreviewPlayback();
    void startPolishing();
  };

  const [musicPreviewLoading,setMusicPreviewLoading]=useState(false);
  const stopPreview=useCallback(()=>musicAuditionRef.current?.stop(),[]);
  useEffect(()=>()=>musicAuditionRef.current?.stop(),[]);
  useEffect(()=>{if(previewingTrackId&&previewingTrackId!==selectedTrackId)stopPreview();},[selectedTrackId,previewingTrackId,stopPreview]);
  const handleTrackPreview=(trackId:string|null)=>{
    stopAllPreviewPlayback();stopSoundOverlays();
    if(!trackId||previewingTrackId===trackId){stopPreview();return;}
    const track=TRACKS.find(item=>item.id===trackId);if(!track)return;
    if(!musicAuditionRef.current)musicAuditionRef.current=createMusicAudition({active:setPreviewingTrackId,progress:setPreviewProgress,loading:setMusicPreviewLoading,error:message=>toast.error('Music preview unavailable',{description:message})});
    musicAuditionRef.current.play(track.id,track.url);
  };

  useEffect(() => {
    const bgm = mixBgmRef.current;
    const track = TRACKS.find((t) => t.id === selectedTrackId);
    if (!selectedTrackId || !track) {
      clearMixBgm();
      applyPreviewMix();
      return;
    }
    if (!bgm) return;
    if (mixBgmTrackIdRef.current !== selectedTrackId) {
      bgm.src = track.url;
      mixBgmTrackIdRef.current = selectedTrackId;
      bgm.currentTime = 0;
    }
    applyPreviewMix();
    const video = videoRef.current;
    if (video && !video.paused) {
      void bgm.play().catch(() => {});
    }
  }, [selectedTrackId, clearMixBgm, applyPreviewMix]);

  const generateAITitle = async () => {
    setIsGeneratingTitle(true);
    try {
      if (!id) throw new Error("Missing clip id");
      const res = await contentApi.generateClipTitle(id, {
        title,
        prompt: prompt || undefined,
      });
      if (res.title) {
        setTitle(res.title.trim().slice(0, 80));
      }
    } catch (error) {
      console.error("Error generating title:", error);
      toast.error("Title generation failed", {
        description: formatClipApiError(error),
      });
    } finally {
      setIsGeneratingTitle(false);
    }
  };

  const generateAICaption = async (opts?: { silent?: boolean }) => {
    if (!title) return;
    setIsGeneratingCaption(true);
    const nicheFocus = nicheFocusLabel(categoryLabel, niches);
    const applyHeuristic = () => {
      const slugTags = [categoryLabel, ...niches]
        .flatMap((s) => String(s || "").split(/[&,/]+/))
        .map((s) => s.trim().replace(/[^a-zA-Z0-9]/g, ""))
        .filter((s) => s.length > 1)
        .slice(0, 6)
        .map((s) => `#${s}`);
      const suggestions = [
        `${title.trim()}`,
        `${title.trim()} — ${nicheFocus}`,
        `New drop: ${title.trim()}. Save this.`,
      ];
      setAiSuggestions(suggestions);
      if (!description.trim() && suggestions[0]) setDescription(suggestions[0]);
      if (!hashtags.length) {
        setHashtags([...new Set(["#NxClip", ...slugTags])].slice(0, 8));
      }
    };
    try {
      if (!id) throw new Error("Missing clip id");
      const res = await contentApi.generateClipCopy(id, {
        title,
        existingHashtags: hashtags.length ? hashtags : undefined,
      });
      const captions = Array.isArray(res.captions) ? res.captions.filter(Boolean).slice(0, 3) : [];
      if (captions.length) {
        const stripTags = (text: string) =>
          text
            .replace(/#[\p{L}\p{N}_]+/gu, ' ')
            .replace(/[ \t]+\n/g, '\n')
            .replace(/\n{3,}/g, '\n\n')
            .replace(/[ \t]{2,}/g, ' ')
            .trim();
        setAiSuggestions(captions.map(stripTags).filter(Boolean));
        if (!description.trim() && captions[0]) setDescription(stripTags(captions[0]));
      } else {
        applyHeuristic();
      }
      if (!hashtags.length && Array.isArray(res.hashtagSets) && res.hashtagSets[0]?.length) {
        setHashtags(
          res.hashtagSets[0]
            .filter((t): t is string => typeof t === "string" && Boolean(t.trim()))
            .map((t) => (t.startsWith("#") ? t : `#${t}`))
            .slice(0, 12),
        );
      }
    } catch (error) {
      console.error("Error generating caption:", error);
      applyHeuristic();
      if (!opts?.silent) {
        toast.error("Caption generation failed", {
          description: formatClipApiError(error, "Used a starter caption instead. You can edit it."),
        });
      }
    } finally {
      setIsGeneratingCaption(false);
    }
  };

  const buildClipEditSpec = useCallback(() => {
    const inMs = manualCompose?0:Math.max(0, Math.round(trimStart * 1000));
    const outMs = manualCompose&&composeSources.length?Math.round(clipTransitionPlan(composeSources,composeTransitions.map(join=>({...join,preserveDuration:true}))).durationFrames*1000/30):Math.max(inMs + 1, Math.round(trimEnd * 1000));
    const vibrance = colorCorrection / 100;
    return {
      inMs,
      outMs,
      aspect: clipAspect,
      ...(manualCompose?{compose:{enabled:true as const,editor:'clip-studio-v3' as const,preset:'reel' as const,aspect:clipAspect,sources:composeSources,transitions:composeTransitions.map(join=>({...join,preserveDuration:true}))}}:{}),
      fxPackId:searchParams.get('manual')==='1'?'none':undefined,
      creatorCategory: categoryLabel || undefined,
      niches: niches.length ? niches : undefined,
      title,
      description,
      // An explicit sentinel survives JSON transport and overwrites a previously saved track.
      bgmTrackId: selectedTrackId || "none",
      // Persist mute buttons as silence so Final Render matches Studio preview
      // (commentary+Foley only when SRC/BGM are muted).
      voiceVolume: isClipMuted ? 0 : clipVolume,
      bgmVolume: isMusicMuted ? 0 : musicVolume,
      masterVolume: Math.min(1.5, masterVolume),
      captions: {
        topText: topText || undefined,
        bottomText: bottomText || undefined,
        styleId: memeCaptionStyle || undefined,
        fontId: captionFontId || undefined,
        textColor: captionTextColor || undefined,
        burnWords: true,
        topX: topOverlay.x,
        topY: topOverlay.y,
        bottomX: bottomOverlay.x,
        bottomY: bottomOverlay.y,
      },
      // Omit hooks that duplicate topText so render does not stack white MemeTop + yellow Hook.
      hooks: (() => {
        const topNorm = topText.trim().toLowerCase();
        const unique = hooks.filter((h) => {
          const t = (h?.text || "").trim();
          if (!t) return false;
          if (!topNorm) return true;
          return t.toLowerCase() !== topNorm;
        });
        return unique.length ? unique : undefined;
      })(),
      silence: { enabled: silenceEnabled, minSilenceMs: 700 },
      crop: { mode: cropMode },
      // Keep Whisper text on the wire so trim autosave cannot drop it client-side.
      transcript: transcriptPreview.trim() || undefined,
      // creatorContext is authoritative (up to 500). polishPrompt stays â‰¤200 for legacy readers.
      polishPrompt: prompt
        ? sanitizeCreatorContext(prompt).slice(0, 200)
        : undefined,
      creatorContext: prompt ? sanitizeCreatorContext(prompt) || undefined : undefined,
      extras: {
        ...typographyExtras(canonicalTypographyRaw),
        clipOverlays,
        editorVideo:effectiveVideo,
        editorVideoDraft:editorVideo,
        hashtags: hashtags.length ? hashtags : undefined,
        // Always send transitions (incl. []) so clearing them invalidates prior burn-in.
        transitions: appliedTransitions,
        enhance: {
          noiseReduced: isNoiseReduced,
          colorCorrection,
          brightness: 1 + vibrance * 0.12,
          saturate: 1 + vibrance * 0.45,
          contrast: 1 + vibrance * 0.18,
        },
      },
    };
  }, [
    clipAspect,
    manualCompose,composeSources,composeTransitions,
    trimStart,
    trimEnd,
    categoryLabel,
    niches,
    title,
    description,
    selectedTrackId,
    clipVolume,
    isClipMuted,
    musicVolume,
    isMusicMuted,
    masterVolume,
    topText,
    bottomText,
    topOverlay,
    bottomOverlay,
    memeCaptionStyle,
    captionFontId,
    canonicalTypographyRaw,
    effectiveVideo,editorVideo,searchParams,clipOverlays,
    captionTextColor,
    hooks,
    silenceEnabled,
    prompt,
    hashtags,
    isNoiseReduced,
    colorCorrection,
    appliedTransitions,
    cropMode,
    transcriptPreview,
  ]);

  const saveClipEditToServer = useCallback(async () => {
    if (!id) return;
    if(manualSavingRef.current)return;
    if(unavailableSavedLayout)return;
    // Do not autosave during burn-in — that spammed clip-edit + cleared render hashes.
    if (isRenderingRef.current || renderPollLockRef.current) return;
    try {
      await saveEditorDraft(id, buildClipEditSpec());
    } catch (err) {
      console.warn("clip-edit autosave failed", err);
      toast.error("Autosave failed", {
        description: formatClipApiError(err, "Your last change may not be saved."),
      });
    }
  }, [id, buildClipEditSpec,unavailableSavedLayout]);

  currentDraftSignatureRef.current=JSON.stringify(buildClipEditSpec());
  const persistAudioDraft=async(contentId:string,draft:NonNullable<typeof pendingAudioEdlRef.current>)=>{
    const receipt=draftReceiptRef.current;
    const saved=await contentApi.patchSoundDesignEdl(contentId,{...draft,expectedDraftHash:receipt?.id===contentId?receipt.hash:undefined});
    if(saved.clipDraftHash&&receipt?.id===contentId)draftReceiptRef.current={id:contentId,hash:saved.clipDraftHash};
  };
  const takeAudioDraftForSave=()=>{
    if(!isClipStudioV3)return pendingAudioEdlRef.current;
    if(pendingAudioEdlRef.current){
      const current=pendingAudioEdlRef.current;
      const proposedMs=previewTimelineDraft?Math.round(clipTransitionPlan(previewTimelineDraft.sources,previewTimelineDraft.transitions).durationFrames*1000/30/editorVideo.speed):current.durationMs;
      if(proposedMs<current.durationMs)pendingAudioEdlRef.current={...current,audioEdl:fitAudioToSequence(current.audioEdl,proposedMs),durationMs:proposedMs};
      return pendingAudioEdlRef.current;
    }
    const hadMusic=persistedSoundDesign?.audioEdl?.some(row=>Boolean(row&&typeof row==='object'&&'type' in row&&row.type==='music'));
    if(!pendingAudioEdlRef.current&&!selectedTrackId&&!hadMusic)return null;
    const durationMs=previewTimelineDraft?Math.round(clipTransitionPlan(previewTimelineDraft.sources,previewTimelineDraft.transitions).durationFrames*1000/30/editorVideo.speed):Math.max(1000,Math.round((trimEnd-trimStart)/editorVideo.speed*1000));
    const items=fitAudioToSequence((effectiveSoundDesign?.audioEdl??[]) as TimelineEdlItem[],durationMs);
    const draft={audioEdl:items.map(item=>({id:item.id,type:item.type,startMs:item.startMs,endMs:item.endMs,gainDb:item.gainDb,fadeInMs:item.fadeInMs,fadeOutMs:item.fadeOutMs,enabled:item.enabled,assetId:item.assetId,metadata:item.metadata})),durationMs};
    pendingAudioEdlRef.current=draft;return draft;
  };
  const saveBeforeSoundDesign=async()=>{
    if(pendingAudioEdlRef.current)throw new Error('Apply Changes before changing the Sound Design plan.');
    if(timelinePendingRef.current)throw new Error('Apply your timeline edits before analyzing or planning audio.');
    if(!id||manualSavingRef.current||isRenderingRef.current||unavailableSavedLayout)throw new Error('Wait for the current save or render to finish.');
    manualSavingRef.current=true;
    try{await saveEditorDraft(id,buildClipEditSpec());}finally{manualSavingRef.current=false;}
  };
  const saveCheckpoint=async(review=false)=>{
    if(t3LayoutBusy||t3LayoutError){toast.message(t3LayoutError?"Resolve the text layout error before saving.":"Wait for the text layout to finish before saving.");return;}
    if(timelinePendingRef.current&&timelineDraftRef.current){if(manualSavingRef.current)return;manualSavingRef.current=true;setSavingCheckpoint(true);try{await applyManualTimeline(timelineDraftRef.current,review?'polish':step);}catch(error){toast.error(error instanceof Error?error.message:'Could not save timeline');}finally{manualSavingRef.current=false;setSavingCheckpoint(false);}return;}
    if(!id||manualSavingRef.current)return;
    const submitted=JSON.stringify(buildClipEditSpec());
    manualSavingRef.current=true;setSavingCheckpoint(true);
    try {
      const pendingAudio=takeAudioDraftForSave();
      if(pendingAudio)await persistAudioDraft(id,pendingAudio);
      const saved=await saveEditorDraft(id,buildClipEditSpec());
      if(!saved.updatedAt)throw new Error('The saved draft has no revision receipt.');
      if(pendingAudioEdlRef.current===pendingAudio)pendingAudioEdlRef.current=null;
      const checkpoint=await contentApi.checkpointClipEdit(id,saved.updatedAt);
      const revisions=checkpoint.clipEditSpec?.extras?.clipEditorRevisions;
      if(Array.isArray(revisions))setClipCheckpoints(revisions as Array<{version:number;contentHash:string;createdAt:string}>);
      if(review&&currentDraftSignatureRef.current===submitted)mergeSearchParams({step:'polish'});
      setHasUnappliedChanges(currentDraftSignatureRef.current!==submitted);
      setCheckpointSaved(currentDraftSignatureRef.current===submitted);toast.success(currentDraftSignatureRef.current===submitted?'Clip version saved':'Version saved. Newer edits remain unsaved.');
    }catch(error){toast.error(error instanceof Error?error.message:'Could not save clip version');}
    finally{manualSavingRef.current=false;setSavingCheckpoint(false);}
  };
  const applyManualTimeline=async(state:ManualTimeline,nextStep=step,createVersion=true)=>{
    if(!id)return;
    const submitted=currentDraftSignatureRef.current;
    const plan=clipTransitionPlan(state.sources,state.transitions);
    const draft={...buildClipEditSpec(),inMs:0,outMs:Math.round(plan.durationFrames*1000/30),fxPackId:'none',compose:{enabled:true as const,editor:'clip-studio-v3' as const,preset:'reel' as const,aspect:clipAspect,sources:state.sources,transitions:state.transitions}};
    if(coachViralApplied)await contentApi.applyClipCoach(id,false);
    const pendingAudio=takeAudioDraftForSave();
    if(pendingAudio)await persistAudioDraft(id,pendingAudio);
    const saved=await saveEditorDraft(id,draft);
    if(!saved.updatedAt)throw new Error('The applied timeline has no revision receipt.');
    if(pendingAudioEdlRef.current===pendingAudio)pendingAudioEdlRef.current=null;
    if(createVersion){
      const checkpoint=await contentApi.checkpointClipEdit(id,saved.updatedAt);
      const revisions=checkpoint.clipEditSpec?.extras?.clipEditorRevisions;
      if(Array.isArray(revisions))setClipCheckpoints(revisions as Array<{version:number;contentHash:string;createdAt:string}>);
    }
    const unchanged=currentDraftSignatureRef.current===submitted;
    const signature=JSON.stringify({...draft,compose:{...draft.compose,transitions:state.transitions.map(join=>({...join,preserveDuration:true}))}});
    // Acknowledge only the submitted timeline; keep buffers, playhead and panel state mounted.
    if(unchanged)timelineSaveSyncRef.current={signature,checkpoint:createVersion};
    setComposeSources(state.sources);setComposeTransitions(state.transitions);
    setComposeEnabled(true);setManualCompose(true);setCoachViralApplied(false);
    setTrimStart(0);setTrimEnd(plan.durationFrames/30);setFinalTrim({start:0,end:plan.durationFrames/30});
    setAppliedTimeline(state);timelinePendingRef.current=false;setTimelinePendingEdits(false);timelineDraftRef.current=null;
    setAppliedDraftSignature(signature);setHasUnappliedChanges(!unchanged);setCheckpointSaved(createVersion&&unchanged);
    setIsDirty(true);clearRenderPreview();
    if(unchanged&&(nextStep!==step||searchParams.get('manual')!=='1'))mergeSearchParams({step:nextStep,manual:'1'});
    toast.success(unchanged?(createVersion?'Clip version saved':'Changes applied'):'Version saved. Newer edits remain unsaved.');
  };
  const applyEditorChanges=async()=>{
    if(!id||manualSavingRef.current||editsLocked||t3LayoutBusy||t3LayoutError)return;
    manualSavingRef.current=true;setSavingCheckpoint(true);
    const submitted=currentDraftSignatureRef.current;
    try{
      const pendingAudio=takeAudioDraftForSave();
      if(pendingAudio&&!timelinePendingRef.current)await persistAudioDraft(id,pendingAudio);
      if(timelinePendingRef.current&&timelineDraftRef.current){await applyManualTimeline(timelineDraftRef.current,step,false);return;}
      const saved=await saveEditorDraft(id,buildClipEditSpec());
      if(!saved.updatedAt)throw new Error('The applied draft has no revision receipt.');
      if(pendingAudioEdlRef.current===pendingAudio)pendingAudioEdlRef.current=null;
      setAppliedDraftSignature(submitted);
      setHasUnappliedChanges(currentDraftSignatureRef.current!==submitted);
      toast.success(currentDraftSignatureRef.current===submitted?'Changes applied':'Changes applied. Newer edits remain unapplied.');
    }catch(error){toast.error(error instanceof Error?error.message:'Could not apply changes');}
    finally{manualSavingRef.current=false;setSavingCheckpoint(false);}
  };
  const appendProjectMedia=async(contentId:string,requestId:string)=>{
    if(timelinePendingRef.current)throw new Error('Apply your timeline edits before appending footage.');
    if(!id||manualSavingRef.current||editsLocked)throw new Error('Wait for the current save or render to finish.');
    manualSavingRef.current=true;setAppendingMedia(true);
    try{
      const current=await contentApi.getUserContentById(id,{cacheBust:true});
      const prior=current.clipEditSpec?.extras?.clipSourceOperations;
      let saved=current;
      if(!Array.isArray(prior)||!prior.some(operation=>operation&&typeof operation==='object'&&(operation as {id?:string}).id===requestId)){
        const draft=JSON.parse(currentDraftSignatureRef.current) as Parameters<typeof contentApi.saveClipEdit>[1];
        const receipt=await saveEditorDraft(id,draft);
        if(!receipt.clipDraftHash)throw new Error('The current draft has no concurrency receipt. Reopen this project.');
        saved=await contentApi.appendClipProjectSources(id,{requestId,expectedDraftHash:receipt.clipDraftHash,sourceContentIds:[contentId]});
      }
      const sequence=manualTimelineFromIR(saved.clipEditSpec?.extras?.timelineIR);
      const labels=(saved.clipEditSpec as {compose?:{sources?:Array<{contentId:string;label?:string}>}}|undefined)?.compose?.sources??[];
      setComposeSources(sequence.sources.map(source=>({...source,label:labels.find(row=>row.contentId===source.contentId)?.label})));setComposeTransitions(sequence.transitions.map(join=>({...join,preserveDuration:true})));
      setComposeEnabled(true);setManualCompose(true);setSourceWaveforms(sourceWaveformsFromMedia(saved.clipEditSpec?.extras?.importedMedia));
      setTrimStart(0);setTrimEnd(Number(saved.clipEditSpec?.outMs??0)/1000);setFinalTrim({start:0,end:Number(saved.clipEditSpec?.outMs??0)/1000});
      if(saved.clipDraftHash)draftReceiptRef.current={id,hash:saved.clipDraftHash};
      setIsDirty(true);setCheckpointSaved(false);toast.success('Footage added to the saved draft');
    }catch(error){throw new Error(formatClipApiError(error));}finally{manualSavingRef.current=false;setAppendingMedia(false);}
  };

  const polishNeedsBurnIn = useCallback(() => {
    return Boolean(
      coachViralApplied ||
        selectedTrackId ||
        topText.trim() ||
        bottomText.trim() ||
        hooks.some((h) => Boolean(h?.text?.trim())) ||
        silenceEnabled ||
        appliedTransitions.length ||
        (captionTextColor && captionTextColor.toUpperCase() !== "#FFFFFF"),
    );
  }, [
    coachViralApplied,
    selectedTrackId,
    topText,
    bottomText,
    hooks,
    silenceEnabled,
    appliedTransitions.length,
    captionTextColor,
  ]);

  const beginRenderLayerProgress = useCallback(() => {
    setRenderDispatchMessage(null);
    const layers = buildRenderLayers({
      soundDesign: persistedSoundDesign,
      soundDesignMixActive,
      hasBgmTrack: Boolean(selectedTrackId),
      hasCaptions: Boolean(
        topText.trim() ||
          bottomText.trim() ||
          hooks.some((h) => Boolean(h?.text?.trim())),
      ),
      hasEffects: Boolean(
        coachViralApplied ||
          silenceEnabled ||
          appliedTransitions.length ||
          isNoiseReduced ||
          colorCorrection > 0,
      ),
    });
    renderProgressStartedAtRef.current = Date.now();
    // Clear any prior completed/failed status so the tick estimator starts at Prep
    // instead of flashing "Final encode" from the previous job.
    setRenderStatus("queued");
    setRenderLayers(layers);
    setRenderLayerIndex(0);
    setRenderLayerPhase("running");
    setRenderLayersExpanded(false);
  }, [
    persistedSoundDesign,
    soundDesignMixActive,
    selectedTrackId,
    topText,
    bottomText,
    hooks,
    coachViralApplied,
    silenceEnabled,
    appliedTransitions.length,
    isNoiseReduced,
    colorCorrection,
  ]);

  const finishRenderLayerProgress = useCallback((ok: boolean) => {
    setRenderLayerPhase(ok ? "completed" : "failed");
    if (ok) {
      setRenderLayerIndex((idx) => Math.max(idx, 99));
    }
  }, []);

  // Advance the layer checklist while burn-in is running (worker has no per-layer events).
  useEffect(() => {
    if (renderLayerPhase !== "running" || !renderLayers.length) return;
    const tick = () => {
      setRenderLayerIndex(
        estimateRenderLayerIndex({
          layerCount: renderLayers.length,
          startedAtMs: renderProgressStartedAtRef.current,
          renderStatus: renderStatusRef.current,
        }),
      );
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [renderLayerPhase, renderLayers.length]);

  // Auto-collapse a few seconds after success; clear idle after dismiss window.
  useEffect(() => {
    if (renderLayerPhase !== "completed") return;
    const collapse = window.setTimeout(() => setRenderLayersExpanded(false), 2500);
    const clear = window.setTimeout(() => setRenderLayerPhase("idle"), 8000);
    return () => {
      window.clearTimeout(collapse);
      window.clearTimeout(clear);
    };
  }, [renderLayerPhase]);

  /** Persist clipEditSpec and wait for media-worker polish (BGM, captions, hooks, trim).
   * If a job is already queued/processing, polls it instead of starting another (avoids 400). */
  const ensurePolishedRender = useCallback(
    async (opts?: {
      download?: boolean;
      toastId?: string;
      loadingMessage?: string;
      force?: boolean;
    }) => {
      if (!id) throw new Error("No active clip ID found.");
      if(timelinePendingRef.current||pendingAudioEdlRef.current)throw new Error('Apply Changes before rendering or exporting.');
      if (renderPollLockRef.current) {
        throw new Error("A render is already in progress. Wait for it to finish.");
      }
      renderPollLockRef.current = true;
      const toastId = opts?.toastId ?? "render-clip";
      let status = String(renderStatusRef.current || "").toLowerCase();

      const isPolishedComplete = (item: {
        clipExportReady?:boolean;
        renderStatus?: string | null;
        hasPolishedRender?: boolean;
        clipEditSpec?: { extras?: Record<string, unknown> | null } | null;
      }) => {
        if(isClipStudioV3)return item.clipExportReady===true;
        const st = String(item.renderStatus || "").toLowerCase();
        const extras = item.clipEditSpec?.extras || {};
        const quality = String(extras.renderQuality || "");
        const hasHash =
          typeof extras.renderSpecHash === "string" && Boolean(extras.renderSpecHash);
        // Require a real polished fingerprint — hasPolishedRender alone reused
        // pre–Sound Design burns and skipped commentary/Foley.
        if (st !== "completed" || quality === "fallback") return false;
        return quality === "polished" && hasHash;
      };

      const renderAgeMs = (item: {
        clipEditSpec?: { extras?: Record<string, unknown> | null } | null;
      }) => {
        const raw = item.clipEditSpec?.extras?.renderQueuedAt;
        if (typeof raw !== "string" && typeof raw !== "number") return Number.POSITIVE_INFINITY;
        const t = Date.parse(String(raw));
        return Number.isFinite(t) ? Date.now() - t : Number.POSITIVE_INFINITY;
      };

      // Match media-worker inline FFmpeg budget (up to ~6 min) + callback latency.
      // Progress UI is RenderLayerProgressBanner — no competing Sonner loading toast.
      const pollUntilDone = async (maxMs = 360_000) => {
        toast.dismiss(toastId);
        const started = Date.now();
        while (Date.now() - started < maxMs) {
          await new Promise((r) => setTimeout(r, Date.now()-started<30_000?3000:Date.now()-started<90_000?5000:10000));
          const polled = await contentApi.getOwnedContentById(id, {
            suppressErrorLog: true,
            cacheBust: true,
          });
          const next = String(polled.renderStatus || "").toLowerCase();
          if (next) {
            status = next;
            setRenderStatus(polled.renderStatus || next);
            setAnalysisRenderVerified(polled.clipExportReady===true,polled.id);
          }
          if (status === "completed" || status === "failed") break;
        }
      };

      const enqueueRender = async (forceNew: boolean, previousJobId?: string | null) => {
        const spec = buildClipEditSpec();
        await saveEditorDraft(id, spec);
        const queued = await contentApi.renderClip(id, {
          clipEditSpec: spec,
          ...(forceNew ? { force: true } : {}),
        });
        const nextStatus = String(
          queued.renderStatus || queued.status || "queued",
        ).toLowerCase();
        const nextJobId = String(queued.jobId || "");
        // Soft 200 "already in progress" must not look like a fresh enqueue — that
        // is what made timeout â†’ Save & Render poll the same hung job forever.
        if (
          forceNew &&
          (queued.alreadyInProgress === true ||
            nextJobId === "in-progress" ||
            (previousJobId && nextJobId && nextJobId === previousJobId))
        ) {
          throw new Error(
            "Server is still holding a stuck render. Retry Save & Render in a few seconds.",
          );
        }
        status = nextStatus;
        setRenderStatus(
          status === "completed" ? "completed" : queued.renderStatus || status,
        );
      };

      try {
        if(isClipStudioV3)await saveEditorDraft(id,buildClipEditSpec());
        const latest = await contentApi.getOwnedContentById(id, {
          suppressErrorLog: true,
          cacheBust: true,
        });
        status = String(latest.renderStatus || status).toLowerCase();
        setRenderStatus(latest.renderStatus || status);
        setAnalysisRenderVerified(latest.clipExportReady===true,latest.id);
        const previousJobId =
          typeof latest.renderJobId === "string" ? latest.renderJobId : null;

        // Stale copy-fallback must not unlock Final Preview — force a real burn-in.
        const latestQuality = String(latest.clipEditSpec?.extras?.renderQuality || "");
        const latestHasHash =
          typeof latest.clipEditSpec?.extras?.renderSpecHash === "string" &&
          Boolean(latest.clipEditSpec?.extras?.renderSpecHash);
        const staleFallback =
          latestQuality === "fallback" ||
          (status === "completed" &&
            latestQuality !== "polished" &&
            !latestHasHash &&
            latest.hasPolishedRender !== true);
        // Hung worker / lost callback — do not poll forever on refresh.
        const staleInFlight =
          (status === "queued" || status === "processing") &&
          renderAgeMs(latest) >= 90_000;
        const mustForce = !isClipStudioV3&&Boolean(opts?.force || staleFallback || staleInFlight);
        const hasSoundDesignMix = (() => {
          const sd = latest.clipEditSpec?.extras?.soundDesign;
          if (!sd || typeof sd !== "object") return soundDesignMixActive;
          const edl = (sd as { audioEdl?: unknown[] }).audioEdl;
          return (
            soundDesignMixActive ||
            (Array.isArray(edl) && edl.length > 0) ||
            Boolean((sd as { audioStoryPlan?: unknown }).audioStoryPlan)
          );
        })();
        // Missing fingerprint after Sound Design plan/EDL â†’ must burn again.
        const soundDesignNeedsBurn =
          hasSoundDesignMix && (!latestHasHash || latestQuality !== "polished");

        const inFlight = status === "queued" || status === "processing";

        if (inFlight && !mustForce) {
          // Never stack a second job — just wait (or soft-fail if it never moves).
          await pollUntilDone(180_000);
          if (status !== "completed" && status !== "failed") {
            throw new Error(
              "Render is still processing. This request is retained; check Final Preview again to resume waiting.",
            );
          }
        } else if (
          !mustForce &&
          !soundDesignNeedsBurn &&
          isPolishedComplete(latest)
        ) {
          // Already burned with a matching fingerprint — do not re-save/re-enqueue
          // (that caused clip-edit spam and cleared hashes mid-session).
          status = "completed";
        } else {
          await enqueueRender(
            !isClipStudioV3&&(mustForce || soundDesignNeedsBurn),
            previousJobId,
          );
          if (status !== "completed") {
            await pollUntilDone(360_000);
          }
        }

        const verified = await contentApi.getOwnedContentById(id, {
          suppressErrorLog: true,
          cacheBust: true,
        });
        status = String(verified.renderStatus || status).toLowerCase();
        setRenderStatus(verified.renderStatus || status);
        setAnalysisRenderVerified(verified.clipExportReady===true,verified.id);
        if (!isPolishedComplete(verified)) {
          clearRenderPreview();
          const quality = String(verified.clipEditSpec?.extras?.renderQuality || "");
          if (status === "failed" || quality === "fallback") {
            throw new Error(
              "Render did not burn edits (encode failed). Retry Save & Render.",
            );
          }
          if (status === "queued" || status === "processing") {
            throw new Error(
              "Render is still processing. This request is retained; check Final Preview again to resume waiting.",
            );
          }
          throw new Error(
            "Render finished without a polished MP4. Retry Save & Render.",
          );
        }
        setIsDirty(false);
      } catch (err) {
        const detail = formatClipApiError(
          err,
          "Could not start or finish render. Your Apply is still saved.",
        );
        throw new Error(detail);
      } finally {
        renderPollLockRef.current = false;
      }

      if (opts?.download) {
        toast.loading("Preparing download…", { id: toastId });
        const mediaUrl = buildGatewayProxyUrl(
          `/content/${id}/media?variant=render&_=${Date.now()}`,
        );
        const res = await fetch(mediaUrl, { cache: "no-store" });
        if (!res.ok) throw new Error(`Download failed (${res.status})`);
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = objectUrl;
        a.download = `${(title || "clip").replace(/[^\w\-]+/g, "_")}.mp4`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(objectUrl);
      }

      return status;
    },
    [id, buildClipEditSpec, title, clearRenderPreview, soundDesignMixActive,isClipStudioV3,saveEditorDraft],
  );

  const handlePublishContent = async () => {
    if (!id) {
      toast.error("No active clip ID found.");
      return;
    }
    if (isAlreadyPublished) {
      toast.error("Already published", {
        description: publishBlockedReason || undefined,
      });
      return;
    }
    if (coachTextCuts && coachTextCuts.length > 1 && !coachViralApplied) {
      toast.error("Apply the Coach edit first", {
        description:
          "Stitch order, joins, and hide-text only burn in after Apply to clip.",
      });
      return;
    }
    if (!renderReady) {
      toast.error("Save & Render required", {
        description: renderGateMessage,
        id: "publish-clip",
      });
      return;
    }
    setIsPublishing(true);
    triggerHaptic("medium");
    try {
      // Render already completed via Save & Render — publish that same MP4 to the feed.
      toast.loading("Submitting to content moderation and feed...", { id: "publish-clip" });
      await contentApi.publish(id, {
        title,
        description,
        caption: socialCaption || title,
        hashtags: hashtags.length ? hashtags : undefined,
        socialPlatforms: socialPlatforms.length ? socialPlatforms : undefined,
      });

      toast.success("Published to your feed", { id: "publish-clip" });
      const planDay = searchParams.get("planDay");
      if (planDay && profile?.uid && id) {
        markPlanDayComplete(profile.uid, planDay, id);
      }
      triggerHaptic("success");
      setIsDirty(false);
      setPublishPreviewOpen(false);
      navigate("/feed", {
        state: { refreshFeed: true, publishedContentId: id },
      });
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to publish clip", {
        description: formatClipApiError(err, "An unexpected error occurred during publication."),
        id: "publish-clip",
      });
      triggerHaptic("error");
    } finally {
      setIsPublishing(false);
    }
  };

  // Dashboard Workflow Intelligence: ?action=hooks generates viral hooks once.
  const autoHooksRanRef = useRef(false);
  useEffect(() => {
    autoHooksRanRef.current = false;
    autoCaptionRanRef.current = false;
    retryAnimateRanRef.current = false;
  }, [id]);

  useEffect(() => {
    const action = searchParams.get("action");
    if (action !== "hooks" || !id || autoHooksRanRef.current) return;
    if (videoLoading || !specHydratedRef.current) return;
    ensurePolishSectionOpen("details");
    // Focus hooks editor once Details is visible
    requestAnimationFrame(() => {
      document.getElementById("clip-hooks-editor")?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    if (hookOptions.length >= 3) {
      autoHooksRanRef.current = true;
      return;
    }
    autoHooksRanRef.current = true;
    let cancelled = false;
    (async () => {
      setIsGeneratingHooks(true);
      try {
        await saveClipEditToServer();
        if (cancelled) return;
        const res = await contentApi.generateClipHooks(id);
        if (cancelled) return;
        const generatedHooks = res.hooks || [];
        setHookOptions(generatedHooks);
        if (!topText.trim() && generatedHooks[0]?.text?.trim()) {
          setTopText(generatedHooks[0].text.trim().slice(0, 50));
          setHooks([generatedHooks[0]]);
          setSelectedHookOptionIndex(0);
        }
        toast.success(
          t("clip_editor.polish.details.hooks_ready", {
            defaultValue: "{{count}} hooks ready — tap one to replace the on-clip hook",
            count: generatedHooks.length,
          }),
        );
        const params = new URLSearchParams(searchParams);
        params.delete("action");
        if (!params.get("step")) params.set("step", "polish");
        setSearchParams(params, { replace: true });
      } catch (err) {
        autoHooksRanRef.current = false;
        toast.error("Hook generation failed", {
          description: formatClipApiError(err),
        });
      } finally {
        if (!cancelled) setIsGeneratingHooks(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot deep link
  }, [id, searchParams, hookOptions.length, saveClipEditToServer, videoLoading]);

  // Auto-generate AI caption once when polish loads and description is empty.
  useEffect(() => {
    if (step !== "polish" || !specHydratedRef.current || autoCaptionRanRef.current) return;
    if (!title.trim()) return;
    if (description.trim()) {
      autoCaptionRanRef.current = true;
      return;
    }
    autoCaptionRanRef.current = true;
    void generateAICaption({ silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot on polish entry
  }, [step, title, description]);

  // Dashboard: ?retryAnimate=1 retries animate-as-clip when media is missing.
  useEffect(() => {
    if (!id || retryAnimateRanRef.current) return;
    if (searchParams.get("retryAnimate") !== "1") return;
    let cancelled = false;
    (async () => {
      try {
        const item = await contentApi.getOwnedContentById(id, { suppressErrorLog: true });
        if (cancelled) return;
        const status = String(item.status || "").toLowerCase();
        const renderFailed = String(item.renderStatus || "").toLowerCase() === "failed";
        const failed = status === "generation_failed" || renderFailed;
        if (item.storageKey && !failed) {
          retryAnimateRanRef.current = true;
          mergeSearchParams({ retryAnimate: null });
          return;
        }
        retryAnimateRanRef.current = true;
        toast.message("Retrying animation…", {
          description: "We'll refresh the preview when the MP4 is ready.",
        });
        const sourceContentId =
          typeof item.clipEditSpec?.sourceContentId === "string"
            ? item.clipEditSpec.sourceContentId
            : undefined;
        await contentApi.retryAnimate(id, { sourceContentId });
        if (cancelled) return;
        let ready = false;
        for (let i = 0; i < 40; i++) {
          await new Promise((r) => setTimeout(r, 2000));
          if (cancelled) return;
          const latest = await contentApi.getUserContentById(id, { suppressErrorLog: true });
          const status = String(latest.status || "").toLowerCase();
          if (latest.storageKey) {
            ready = true;
            toast.success("Animation ready — loading preview");
            // Trigger media reload by clearing then re-setting via navigation params
            const mediaUrl = buildGatewayProxyUrl(
              `/content/${id}/media?variant=master`,
            );
            try {
              const res = await fetch(mediaUrl, { cache: "no-store" });
              if (res.ok) {
                const blob = await res.blob();
                if (blob.size >= 64) {
                  setVideoSrc(URL.createObjectURL(blob));
                }
              }
            } catch {
              /* load effect may still recover on remount */
            }
            break;
          }
          if (status === "generation_failed" || status === "failed") {
            toast.error("Animation retry failed");
            break;
          }
        }
        if (!ready && !cancelled) {
          toast.message("Still processing", {
            description: "Animation is taking longer — refresh in a minute.",
          });
        }
        mergeSearchParams({ retryAnimate: null });
      } catch (err) {
        retryAnimateRanRef.current = false;
        toast.error("Retry animate failed", {
          description: formatClipApiError(err),
        });
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot deep link
  }, [id, searchParams]);

  /** Burn current edits once. After success, load final MP4 into preview; Publish/Download unlock. */
  const handleSaveAndRender = async () => {
    if (!id) {
      toast.error("No active clip ID found.");
      return;
    }
    if (coachTextCuts && coachTextCuts.length > 1 && !coachViralApplied) {
      toast.error("Apply the Coach edit first", {
        description:
          "Stitch order, joins, and hide-text only burn in after Apply to clip.",
      });
      return;
    }
    setIsRendering(true);
    beginRenderLayerProgress();
    triggerHaptic("medium");
    try {
      // Always force on this button: after a client timeout the server may still
      // say queued/processing — reuse/poll would hang on the same dead job again.
      await ensurePolishedRender({
        toastId: "save-render",
        force: !isClipStudioV3,
      });
      setRenderStatus("completed");
      finishRenderLayerProgress(true);
      await loadRenderPreview();
      toast.success("Final render ready — play it below, then Publish or Download", {
        id: "save-render",
      });
      triggerHaptic("success");
    } catch (err: any) {
      clearRenderPreview();
      let observed=String(renderStatusRef.current||'').toLowerCase();
      if(isClipStudioV3){
        try{const saved=await contentApi.getOwnedContentById(id,{cacheBust:true,suppressErrorLog:true});observed=String(saved.renderStatus||observed).toLowerCase();setRenderStatus(observed);}
        catch{/* A failed status check does not establish a failed worker. */}
      }
      const dispatchFailure=renderDispatchFailureMessage(err);
      if(isClipStudioV3&&dispatchFailure&&observed==='queued'){
        setRenderDispatchMessage(dispatchFailure);setRenderLayerPhase('blocked');toast.dismiss('save-render');
      }else if(isClipStudioV3&&(observed==='queued'||observed==='processing')){
        setRenderLayerPhase('waiting');toast.dismiss('save-render');
      }else{
        if(!isClipStudioV3)setRenderStatus('failed');
        finishRenderLayerProgress(false);
        toast.error('Render could not finish',{description:formatClipApiError(err,'Your saved edits are retained.'),id:'save-render'});
        triggerHaptic('error');
      }
    } finally {
      setIsRendering(false);
    }
  };

  /** Download the completed render only — no re-render (use Save & Render first). */
  const handleRenderDownload = async () => {
    if(isClipStudioV3&&timelinePendingRef.current){toast.message('Apply your timeline edits before exporting.');return;}
    if (!id) {
      toast.error("No active clip ID found.");
      return;
    }
    if (!renderReady) {
      toast.error("Save & Render required", {
        description: renderGateMessage,
        id: "render-clip",
      });
      return;
    }
    setIsRendering(true);
    triggerHaptic("medium");
    try {
      toast.loading("Preparing download…", { id: "render-clip" });
      if(isClipStudioV3){
        await saveEditorDraft(id,buildClipEditSpec());
        await exportSavedClip(id);
        toast.success('Download started',{id:'render-clip'});
        return;
      }
      const mediaUrl = buildGatewayProxyUrl(
        `/content/${id}/media?variant=render&_=${Date.now()}`,
      );
      const res = await fetch(mediaUrl, { cache: "no-store" });
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = `${(title || "clip").replace(/[^\w\-]+/g, "_")}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
      toast.success("Download started", { id: "render-clip" });
      triggerHaptic("success");
    } catch (err: any) {
      console.error(err);
      toast.error("Download failed", {
        description: formatClipApiError(err, "Could not export this clip."),
        id: "render-clip",
      });
      triggerHaptic("error");
    } finally {
      setIsRendering(false);
    }
  };

  // Editor dirty-tracking lifecycle; hydration is owned by the media-load effect.
  useEffect(() => {
    isLoaded.current = false;
    suppressDirtyRef.current = true;
    clearRenderPreview();
    const timer = setTimeout(() => {
      isLoaded.current = true;
    }, 400);
    return () => clearTimeout(timer);
  }, [id, clearRenderPreview]);

  const saveToLocalStorage = useCallback(() => {
    if (!id || !specHydratedRef.current) return;
    const data = {
      trimStart,
      trimEnd,
      selectedTrackId,
      topText,
      bottomText,
      topOverlay,
      bottomOverlay,
      memeCaptionStyle,
      captionFontId,
      ...typographyExtras(canonicalTypographyRaw),
      updatedAt: new Date().toISOString()
    };
    safeLocalStorage.setItem(`nexaclip_editor_autosave:${id}`, safeStringify(data));
  }, [id, trimStart, trimEnd, selectedTrackId, topText, bottomText, topOverlay, bottomOverlay, memeCaptionStyle, captionFontId, canonicalTypographyRaw]);

  // Legacy autosave only. V3 persists through explicit Apply/Save actions.
  useEffect(() => {
    if(isClipStudioV3)return;
    const interval = setInterval(() => {
      saveToLocalStorage();
      void saveClipEditToServer();
    }, 300000);
    return () => clearInterval(interval);
  }, [saveToLocalStorage, saveClipEditToServer,isClipStudioV3]);

  // Legacy local recovery stays automatic; V3 edits remain explicitly unapplied.
  useEffect(() => {
    if(!isClipStudioV3)saveToLocalStorage();
  }, [trimStart, trimEnd, selectedTrackId, saveToLocalStorage,isClipStudioV3]);

  const t3LayerSignature=JSON.stringify(t3Composition.layers);
  // Track real user edits only — ignore hydration / post-render state sync.
  useEffect(() => {
    if (!isLoaded.current || !specHydratedRef.current || suppressDirtyRef.current) return;
    const receipt=timelineSaveSyncRef.current;
    timelineSaveSyncRef.current=null;
    setIsDirty(true);
    if(receipt&&receipt.signature===currentDraftSignatureRef.current){setCheckpointSaved(receipt.checkpoint);setHasUnappliedChanges(false);}
    else {setCheckpointSaved(false);setHasUnappliedChanges(true);}
    // New edits invalidate the final-render preview — back to live CSS/mix preview.
    clearRenderPreview();
  }, [trimStart, trimEnd, selectedTrackId, topText, bottomText, topOverlay, bottomOverlay, memeCaptionStyle, captionFontId, captionTextColor, title, description, prompt, hooks, silenceEnabled, hashtags, colorCorrection, isNoiseReduced, clipVolume, musicVolume, masterVolume, appliedTransitions, editorVideo, clipOverlays, cropMode, coachViralApplied, coachTextCuts, coachStitchJoins, canonicalTypographyRaw, t3LayerSignature, clipAspect, isClipMuted, isMusicMuted, isMasterMuted, persistedSoundDesign, clearRenderPreview]);

  // Resume a *fresh* in-flight render after refresh. Stale queued/processing jobs
  // must NOT auto force-restart here — that toasted timeout on every polish open.
  useEffect(() => {
    if (!id || step !== "polish") return;
    if (isRenderingRef.current) return;
    let cancelled = false;
    void (async () => {
      try {
        const latest = await contentApi.getOwnedContentById(id, {
          suppressErrorLog: true,
          cacheBust: true,
        });
        if (cancelled) return;
        let status = String(latest.renderStatus || "").toLowerCase();
        setRenderStatus(latest.renderStatus || status);
        setAnalysisRenderVerified(latest.clipExportReady===true,latest.id);
        if (status !== "queued" && status !== "processing") {
          if (status === "completed") setIsDirty(false);
          return;
        }

        const extras = latest.clipEditSpec?.extras || {};
        const quality = String(extras.renderQuality || "");
        const hasHash =
          typeof extras.renderSpecHash === "string" && Boolean(extras.renderSpecHash);
        // Lost callback: polished asset exists but status never flipped to completed.
        if (
          latest.hasPolishedRender === true &&
          quality !== "fallback" &&
          (quality === "polished" || hasHash)
        ) {
          setRenderStatus("completed");
          setIsDirty(false);
          try {
            await loadRenderPreview();
          } catch {
            /* live preview stays if media fetch fails */
          }
          return;
        }

        const queuedRaw = extras.renderQueuedAt;
        const queuedMs =
          typeof queuedRaw === "string" || typeof queuedRaw === "number"
            ? Date.parse(String(queuedRaw))
            : NaN;
        const ageMs = Number.isFinite(queuedMs)
          ? Date.now() - queuedMs
          : Number.POSITIVE_INFINITY;

        // Zombie job from a prior session — leave it for Save & Render (force).
        if (ageMs >= 90_000 && isClipStudioV3) {
          beginRenderLayerProgress();setRenderLayerPhase('waiting');return;
        }
        if (ageMs >= 90_000) {
          setRenderStatus("failed");
          toast.message("Previous render didn't finish", {
            id: "save-render",
            description: "Tap Save & Render to burn a new final preview.",
          });
          return;
        }

        if (isRenderingRef.current) return;
        setIsRendering(true);
        beginRenderLayerProgress();
        toast.dismiss("save-render");

        const started = Date.now();
        while (!cancelled && Date.now() - started < 90_000) {
          await new Promise((r) => setTimeout(r, Date.now()-started<30_000?5000:10000));
          const polled = await contentApi.getOwnedContentById(id, {
            suppressErrorLog: true,
            cacheBust: true,
          });
          const next = String(polled.renderStatus || "").toLowerCase();
          if (next) {
            status = next;
            if (!cancelled) {setRenderStatus(polled.renderStatus || next);setAnalysisRenderVerified(polled.clipExportReady===true,polled.id);}
          }
          if (status === "completed" || status === "failed") break;
        }
        if (cancelled) return;
        if (status === "completed") {
          setIsDirty(false);
          finishRenderLayerProgress(true);
          await loadRenderPreview();
          toast.success("Final render ready — play it below", { id: "save-render" });
        } else if (status === "failed") {
          finishRenderLayerProgress(false);
          toast.error("Render failed — tap Save & Render to retry", {
            id: "save-render",
          });
        } else {
          // Still in flight after 90s — don't auto-force (worker may be slow or dead).
          if(isClipStudioV3){setRenderLayerPhase('waiting');toast.dismiss('save-render');return;}
          setRenderStatus("failed");
          finishRenderLayerProgress(false);
          toast.message("Render is taking longer than expected", {
            id: "save-render",
            description: "Tap Save & Render to restart the burn-in.",
          });
        }
      } catch {
        if (!cancelled) {
          if(isClipStudioV3){setRenderLayerPhase('waiting');toast.dismiss('save-render');return;}
          finishRenderLayerProgress(false);
          toast.message("Couldn't check render status", {
            id: "save-render",
            description: "Tap Save & Render if the final preview isn't ready.",
          });
        }
      } finally {
        if (!cancelled) setIsRendering(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one resume pass per clip/step
  }, [id, step, loadRenderPreview]);

  // If a completed render already exists (reload / prior session), show it in polish preview.
  useEffect(() => {
    if (step !== "polish" || !renderReady || renderPreviewSrc || isRendering) return;
    let cancelled = false;
    void (async () => {
      try {
        await loadRenderPreview();
      } catch {
        if (!cancelled) {
          /* keep live preview if render asset is not fetchable yet */
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [step, renderReady, renderPreviewSrc, isRendering, loadRenderPreview]);

  // Revoke render preview blob on leave / content change.
  useEffect(() => {
    return () => {
      if (renderPreviewUrlRef.current) {
        URL.revokeObjectURL(renderPreviewUrlRef.current);
        renderPreviewUrlRef.current = null;
      }
    };
  }, [id]);

  // Tab/window close warning. In-app leave confirm needs a data router (useBlocker);
  // App uses BrowserRouter, so we only guard hard navigations here.
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isDirty]);

  const generateTransitionSuggestions = useCallback(async (opts?: { silent?: boolean }) => {
    setIsGeneratingTransitions(true);
    const window = polishWindow(finalTrim, trimStart, trimEnd);
    const applyCoachFallback = () => {
      const fromCoach = transitionsFromCoachBeats(markers, window.start, window.end);
      if (fromCoach.length) {
        setTransitionSuggestions(fromCoach);
        if (!opts?.silent) {
          toast.message("Transitions from AI Coach beats", {
            description: "Preview on the player — burn-in on export is next.",
          });
        }
        return true;
      }
      return false;
    };
    try {
      if (!id) throw new Error("Missing clip id");
      const res = await contentApi.suggestClipTimeline(id, {
        kind: "transitions",
        durationSec: Math.max(window.end, DURATION),
        trimStartSec: window.start,
        trimEndSec: window.end,
      });
      if (Array.isArray(res.transitions) && res.transitions.length) {
        setTransitionSuggestions(
          res.transitions.map((s) => ({
            time: toClipRelativeTime(Number(s.time), window.start, window.end),
            type: String(s.type),
            caption: s.caption ? String(s.caption) : undefined,
            sfx: s.sfx ? String(s.sfx) : undefined,
          })),
        );
        if (!opts?.silent) {
          toast.success("Transition suggestions ready");
        }
        return;
      }
      if (!applyCoachFallback() && !opts?.silent) {
        toast.message("No transitions yet", {
          description: "Run AI Coach analyze (or AI Scan on Trim) so we have beats to suggest from.",
        });
      }
    } catch (error) {
      console.error("Error generating transitions:", error);
      if (applyCoachFallback()) return;
      if (!opts?.silent) {
        toast.error("Transition suggestions failed", {
          description: formatClipApiError(error, "Enhance transitions are preview-only."),
        });
      }
    } finally {
      setIsGeneratingTransitions(false);
    }
  }, [DURATION, finalTrim, id, markers, trimEnd, trimStart]);

  // Auto-suggest transitions when entering Polish / Enhance — skip when Coach viral stitch is locked.
  const transitionsAutoForIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (step !== "polish" || !id || coachViralApplied) return;
    if (transitionSuggestions.length > 0 || isGeneratingTransitions) return;
    if (transitionsAutoForIdRef.current === id) return;
    transitionsAutoForIdRef.current = id;
    void generateTransitionSuggestions({ silent: true });
  }, [
    step,
    id,
    coachViralApplied,
    transitionSuggestions.length,
    isGeneratingTransitions,
    generateTransitionSuggestions,
  ]);

  // The guarded Polish-entry effect above owns automatic requests.
  // Enhance must not retry failed/empty suggestions on every busy-state change.

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const onWheel = (e: globalThis.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
        const zoomAmount = e.deltaY > 0 ? -0.2 : 0.2;
        setZoomLevel((z) => Math.min(5, Math.max(1, z + zoomAmount)));
        return;
      }
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [step]);

  // Centering logic for zoom
  useEffect(() => {
    if (scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const scrollWidth = container.scrollWidth;
      const playheadX = (currentTime / DURATION) * scrollWidth;

      container.scrollTo({
        left: playheadX - container.clientWidth / 2,
        behavior: zoomLevel > 1 ? "auto" : "smooth"
      });
    }
  }, [zoomLevel]);

  const polishSteps = [
    { label: "clip_editor.overlays.steps.transcribing", subtext: "clip_editor.overlays.steps.transcribing_sub" },
    { label: "clip_editor.overlays.steps.generating_captions", subtext: "clip_editor.overlays.steps.generating_captions_sub" },
    { label: "clip_editor.overlays.steps.suggesting_effects", subtext: "clip_editor.overlays.steps.suggesting_effects_sub" }
  ];

  useEffect(() => {
    if (isPlaying && scrollContainerRef.current && zoomLevel > 1) {
      const container = scrollContainerRef.current;
      const scrollWidth = container.scrollWidth;
      const playheadX = (currentTime / DURATION) * scrollWidth;

      const scrollLeft = container.scrollLeft;
      const viewWidth = container.clientWidth;

      if (playheadX < scrollLeft + viewWidth * 0.2 || playheadX > scrollLeft + viewWidth * 0.8) {
        container.scrollTo({
          left: playheadX - viewWidth / 2,
          behavior: "smooth"
        });
      }
    }
  }, [currentTime, isPlaying, zoomLevel, DURATION]);

  const enhanceClipWindow = polishWindow(finalTrim, trimStart, trimEnd);
  const coachBeat = pickCoachTransition(transitionSuggestions);

  const showTransitionFlash = useCallback(
    (s: { type: string; caption?: string; sfx?: string }, holdMs = 1100) => {
      transitionPreviewActiveRef.current = true;
      setTransitionPreview({
        type: s.type,
        caption: s.caption,
        sfx: s.sfx,
      });
      if (transitionPreviewTimerRef.current) {
        window.clearTimeout(transitionPreviewTimerRef.current);
      }
      transitionPreviewTimerRef.current = window.setTimeout(() => {
        setTransitionPreview(null);
        transitionPreviewActiveRef.current = false;
        transitionPreviewTimerRef.current = null;
      }, holdMs);
    },
    [],
  );

  /** Advance source playhead through Coach keep-ranges; returns true if stitch handled the tick. */
  const tickCoachStitch = useCallback(
    (el: HTMLVideoElement, t: number) => {
      const cuts = coachTextCuts;
      if (!coachStitchPlayRef.current || !cuts?.length) return false;
      let idx = coachStitchIndexRef.current;
      if (idx < 0 || idx >= cuts.length) {
        idx = 0;
        coachStitchIndexRef.current = 0;
      }
      const cur = cuts[idx]!;
      if (t < cur.start - 0.12) {
        el.currentTime = cur.start;
        setCurrentTime(cur.start);
        return true;
      }
      if (t >= cur.end - 0.05) {
        if (idx < cuts.length - 1) {
          const flash = joinToFlash(coachStitchJoins[idx]);
          if (flash) showTransitionFlash(flash, 700);
          const next = cuts[idx + 1]!;
          coachStitchIndexRef.current = idx + 1;
          el.currentTime = next.start;
          setCurrentTime(next.start);
        } else if (isReviewingTrimRef.current) {
          // Review handler advances to polish — do not loop the stitch.
          return true;
        } else {
          el.pause();
          setIsPlaying(false);
          mixBgmRef.current?.pause();
          coachStitchIndexRef.current = 0;
          el.currentTime = cuts[0]!.start;
          setCurrentTime(cuts[0]!.start);
        }
        return true;
      }
      return true;
    },
    [coachTextCuts, coachStitchJoins, joinToFlash, showTransitionFlash],
  );

  const applyTransitionPreview = (s: { time: number; type: string; caption?: string; sfx?: string; durationMs?:number },persist=true) => {
    const abs = Math.min(
      enhanceClipWindow.end - 0.05,
      enhanceClipWindow.start + Math.max(0, s.time)*(persist?1:editorVideo.speed),
    );
    if(persist)setAppliedTransitions((prev) => {
      const next = prev.filter((p) => !(Math.abs(p.time - s.time) < 0.05 && p.type === s.type));
      return [...next, s];
    });
    const el = videoRef.current;
    let flashed = false;
    const runFlash = () => {
      if (flashed) return;
      flashed = true;
      showTransitionFlash(s, s.durationMs??1200);
      if (el?.paused) {
        void el.play().then(() => setIsPlaying(true)).catch(() => {});
        const bgm = mixBgmRef.current;
        const track = TRACKS.find((t) => t.id === selectedTrackId);
        if (bgm && track && selectedTrackId) {
          if (mixBgmTrackIdRef.current !== selectedTrackId) {
            bgm.src = track.url;
            mixBgmTrackIdRef.current = selectedTrackId;
          }
          applyPreviewMix();
          void bgm.play().catch(() => {});
        }
      }
    };
    if (el) {
      const onSeeked = () => {
        el.removeEventListener("seeked", onSeeked);
        runFlash();
      };
      el.addEventListener("seeked", onSeeked);
      el.currentTime = abs;
      setCurrentTime(abs);
      window.setTimeout(() => {
        el.removeEventListener("seeked", onSeeked);
        runFlash();
      }, 200);
    } else {
      seekVideo(abs);
      runFlash();
    }
    toast.success(
      t("clip_editor.polish.enhance.transition_preview", {
        defaultValue: "Previewing {{type}} at {{time}}",
        type: s.type,
        time: formatTime(s.time),
      }),
      {
        description: t("clip_editor.polish.enhance.transition_preview_note", {
          defaultValue:
            "This marker shows the edit point. Final Preview renders the actual transition and sound.",
        }),
      },
    );
  };

  const editorHistory=useEditorHistory({trimStart,trimEnd,editorVideo,clipOverlays,clipAspect,topText,bottomText,captionFontId,captionTextColor,memeCaptionStyle,topOverlay,bottomOverlay,canonicalTypographyRaw,t3Layers:t3Composition.layers,t3SafeInset:t3Composition.safeInset,hooks,clipVolume,musicVolume,masterVolume,isClipMuted,isMusicMuted,title,description,selectedTrackId,cropMode},snapshot=>{
    setTrimStart(snapshot.trimStart);setTrimEnd(snapshot.trimEnd);setEditorVideo(snapshot.editorVideo);setClipOverlays(snapshot.clipOverlays);setClipAspect(snapshot.clipAspect);
    setTopText(snapshot.topText);setBottomText(snapshot.bottomText);setCaptionFontId(snapshot.captionFontId);setCaptionTextColor(snapshot.captionTextColor);setMemeCaptionStyle(snapshot.memeCaptionStyle);
    setTopOverlay(snapshot.topOverlay);setBottomOverlay(snapshot.bottomOverlay);setCanonicalTypographyRaw(snapshot.canonicalTypographyRaw);setHooks(snapshot.hooks);
    t3RebuildSeq.current+=1;setT3Composition(previous=>({...previous,layers:snapshot.t3Layers,safeInset:snapshot.t3SafeInset,activeLayerId:snapshot.t3Layers.some(layer=>layer.id===previous.activeLayerId)?previous.activeLayerId:snapshot.t3Layers[0]?.id??""}));
    setClipVolume(snapshot.clipVolume);setMusicVolume(snapshot.musicVolume);setMasterVolume(snapshot.masterVolume);setIsClipMuted(snapshot.isClipMuted);setIsMusicMuted(snapshot.isMusicMuted);
    setTitle(snapshot.title);setDescription(snapshot.description);setSelectedTrackId(snapshot.selectedTrackId);setCropMode(snapshot.cropMode);setCheckpointSaved(false);
  },isClipStudioV3&&!videoLoading&&specHydratedRef.current,!t3LayoutBusy);

  const previewTimelineSource=async(source:ManualClip,timeMs:number)=>{
    if(!id)return;
    setPreferFinalPreview(false);setPreviewOriginal(true);
    if(source.contentId===id){if(masterVideoSrcRef.current){setVideoSrc(masterVideoSrcRef.current);setOriginalVideoSrc(masterVideoSrcRef.current);setPreviewSourceId(id);}seekVideo(timeMs/1000);return;}
    if(sourcePreviewRef.current?.id===source.contentId){setOriginalVideoSrc(sourcePreviewRef.current.url);seekVideo(timeMs/1000);return;}
    if(!importedPreviewRef.current){toast.message('Render Final Preview to review this legacy source sequence.');return;}
    const sequence=(sourcePreviewRef.current?.sequence??0)+1;
    const previous=sourcePreviewRef.current;
    sourcePreviewAbortRef.current?.abort();
    const controller=new AbortController();sourcePreviewAbortRef.current=controller;
    sourcePreviewRef.current={sequence,id:'',url:previous?.url??''};
    try{
      const response=await fetch(buildGatewayProxyUrl(`/content/${id}/media?variant=source&source=${encodeURIComponent(source.contentId)}`),{cache:'no-store',signal:controller.signal});
      if(!response.ok)throw new Error('The imported source preview could not load.');
      const blob=await response.blob();if(controller.signal.aborted||sourcePreviewRef.current?.sequence!==sequence)return;
      const url=URL.createObjectURL(blob);if(previous?.url)URL.revokeObjectURL(previous.url);
      sourcePreviewRef.current={sequence,id:source.contentId,url};
      videoRef.current?.pause();setIsPlaying(false);
      videoRef.current?.addEventListener('loadedmetadata',()=>seekVideo(timeMs/1000),{once:true,signal:controller.signal});
      setVideoSrc(url);setOriginalVideoSrc(url);setPreviewSourceId(source.contentId);
    }catch(error){if(!controller.signal.aborted)toast.error(error instanceof Error?error.message:'Source preview could not load.');}
  };
  const requestPreviewFullscreen=async()=>{
    const stage=step==='trim'?trimPreviewRef.current:polishPreviewRef.current;
    const target=isClipStudioV3?(stage?.closest<HTMLElement>('[data-clip-player]')??stage):stage;
    if(!target)return;
    try{if(document.fullscreenElement)await document.exitFullscreen();else await target.requestFullscreen();}
    catch{toast.error('Fullscreen is unavailable in this browser.');}
  };
  const previewGuides=isClipStudioV3&&showSafeAreas&&!previewReadOnly?<div aria-hidden="true" className="pointer-events-none absolute inset-[5%] z-30 border border-dashed border-white/60"><span className="absolute left-1 top-1 rounded bg-black/60 px-1 text-[10px] text-white">Safe area · preview only</span></div>:null;
  const analysisBlocked=analysisPrerequisite(composeEnabled,Boolean(analysisRenderReceipt&&analysisRenderReceipt.id===id&&analysisRenderReceipt.ready),hasUnappliedChanges||timelinePendingEdits||Boolean(pendingAudioEdlRef.current),isRendering);
  const prepareAnalysisPreview=()=>{if(analysisBlocked==='apply'){void saveCheckpoint();return;}if(step==='polish')void handleSaveAndRender();else{stopAllPreviewPlayback();stopSoundOverlays();mergeSearchParams({step:'polish'});}};
  const sequenceSoundDesignPanel=(composeEnabled&&id?<SoundDesignPanel
                  onAutomaticTransitions={isClipStudioV3&&composeSources.length>1?()=>{stopAllPreviewPlayback();stopSoundOverlays();setAutomaticAssistanceRequest(crypto.randomUUID());}:undefined}
                  analysisBlocked={analysisBlocked} onPrepareAnalysis={prepareAnalysisPreview} prepareAnalysisLabel={step==='polish'?'Render preview':'Go to Polish'}
                  onDraftChange={isClipStudioV3?stageAudioDraft:undefined}
                  originalAudioPreview={videoSrc?{url:videoSrc,startSec:trimStart}:undefined}
                  musicPreviewUrl={TRACKS.find(track=>track.id===selectedTrackId)?.url}
                  onBeforeAudition={()=>{stopAllPreviewPlayback();stopSoundOverlays();}}
                  previewMuted={isClipStudioV3&&isPreviewMuted}
                  beforeAction={isClipStudioV3?saveBeforeSoundDesign:undefined}
                  onBusyChange={isClipStudioV3?setSoundDesignBusy:undefined}
                  contentId={id}
                  durationSec={Math.max(0.033, (trimEnd - trimStart)/editorVideo.speed)}
                  creatorContext={prompt}
                  storyEngine
                  disabled={editsLocked}
                  reviewHostEl={soundReviewHost}
                  initialSoundDesign={effectiveSoundDesign}
                  libraryMusic={isClipStudioV3?libraryMusicProjection.music:undefined}
                  onApplied={(snapshot) => {
                    setSoundDesignMixActive(true);
                    if (snapshot) setPersistedSoundDesign(snapshot);
                  }}
                  onOriginalLevelChange={(linear, muted) => {
                    if (editsLocked) return;
                    syncingFromSrcRef.current = true;
                    setClipVolume(linear);
                    setIsClipMuted(Boolean(muted) || linear < 0.0001);
                    queueMicrotask(() => {
                      syncingFromSrcRef.current = false;
                    });
                  }}
                  onMusicMuteChange={(muted) => {
                    if (editsLocked) return;
                    setIsMusicMuted(Boolean(muted));

                  }}
                  onRegisterOriginalSync={(api) => {
                    soundOriginalSyncRef.current = api;
                  }}
                  onRegisterMusicSync={(api) => {
                    soundMusicSyncRef.current = api;
                  }}
                />:null);
  const sourceAudioWaveforms=useSourceWaveforms(id,(composeEnabled&&composeSources.length?composeSources.map(source=>source.contentId):id?[id]:[]),sourceWaveforms,isClipStudioV3&&!videoLoading&&hydratedProjectId===id);
  const timelineMusic=effectiveSoundDesign?.audioEdl?.find(item=>item&&typeof item==='object'&&(item as {type?:string}).type==='music') as {id?:string;assetId?:string;startMs?:number;endMs?:number}|undefined;
  const beatMusicPath=musicBeatRequestPath(id,selectedTrackId,timelineMusic);
  const sequenceTimeline=(id&&!videoLoading?<ManualTimelinePanel onPlayPreview={()=>void togglePlayback()} key={id} appliedTimeline={appliedTimeline} automaticAssistanceRequest={automaticAssistanceRequest} requestedTransition={requestedTransition} sources={composeEnabled&&composeSources.length?composeSources:[{contentId:id,label:title,order:0,inMs:Math.round(trimStart*1000),outMs:Math.round(trimEnd*1000)}]} transitions={composeTransitions} overlays={t3Composition.layers} graphics={clipOverlays} audioEdl={effectiveSoundDesign?.audioEdl}
    onLayerSelect={(kind,layerId)=>{stopAllPreviewPlayback();if(kind==='text')onT3SelectLayer(layerId);}}
    onLayerTiming={(kind,layerId,startMs,endMs)=>{if(kind==='text'){const next={...t3Composition,activeLayerId:layerId,layers:t3Composition.layers.map(layer=>layer.id===layerId?{...layer,startMs,endMs}:layer)};onT3CompositionChange(next);}else setClipOverlays(previous=>previous.map(layer=>layer.id===layerId?{...layer,startMs,endMs}:layer));}}
    onDraftChange={stageTimelinePreview}
    onEditAudio={()=>{if(soundReviewHost?.childElementCount)soundReviewHost.scrollIntoView({block:'start',behavior:'smooth'});else toast.message('Choose a Sound Library track or add a Sound Design treatment to edit audio here.');}}
 musicTiming={timelineMusic?{startMs:timelineMusic.startMs??0,endMs:timelineMusic.endMs}:undefined} musicUrl={beatMusicPath?buildGatewayProxyUrl(beatMusicPath):undefined} mediaProjectId={importedPreviewRef.current?id:undefined} playbackSpeed={editorVideo.speed} audioLabel={selectedTrackId?`Music · ${selectedTrackId}`:undefined} waveforms={sourceAudioWaveforms.waveforms} waveformStatus={sourceAudioWaveforms.status} onRetryWaveform={sourceAudioWaveforms.retry} timelineTimeMs={showingFinalRender?currentTime*1000:sequencePreview.active?currentTime*1000/editorVideo.speed:undefined} sourceTimeMs={currentTime*1000} previewSourceId={previewSourceId??(composeEnabled?composeSources[0]?.contentId:id)} disabled={editsLocked||t3LayoutBusy||savingCheckpoint} onSave={applyManualTimeline} onDirtyChange={setTimelinePendingEdits} onSeek={(source,timeMs,timelineMs)=>{stopAllPreviewPlayback();stopSoundOverlays();if(manualCompose&&importedPreviewRef.current&&previewSequenceSources.length>1&&!showingFinalRender){setPreviewOriginal(false);setPreferFinalPreview(false);sequencePreview.seek(timelineMs!==undefined?timelineMs*editorVideo.speed:timelineSourceSeekMs(clipTransitionPlan(previewSequenceSources,previewSequenceJoins),source,timeMs));return;}if(showingFinalRender&&videoRef.current){const plan=clipTransitionPlan(composeEnabled&&composeSources.length?composeSources:[source],composeTransitions);const seconds=timelineSourceSeekMs(plan,source,timeMs,editorVideo.speed)/1000;videoRef.current.currentTime=seconds;setCurrentTime(seconds);}else void previewTimelineSource(source,timeMs);}}/>:null);

  const leftPanelRef=useRef<HTMLElement|null>(null);
  useEffect(()=>{
    if(!isClipStudioV3)return;
    let frame=0;
    const measure=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const panel=leftPanelRef.current;if(panel)panel.style.setProperty('--clip-left-height',`${Math.max(240,window.innerHeight-Math.max(12,panel.getBoundingClientRect().top)-12)}px`);});};
    measure();window.addEventListener('resize',measure);window.addEventListener('scroll',measure,true);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',measure);window.removeEventListener('scroll',measure,true);};
  },[isClipStudioV3,id,composeEnabled,manualCompose,videoLoading]);
  const previewTime=sequencePreview.active?currentTime/editorVideo.speed:previewOriginal?currentTime:showingFinalRender?currentTime:step==='trim'?currentTime:Math.max(0,(currentTime-trimStart)/editorVideo.speed);
  const previewLength=sequencePreview.active?sequencePreview.control.duration()/1000/editorVideo.speed:previewOriginal?DURATION:showingFinalRender?(renderPreviewDuration||0):step==='trim'?DURATION:(trimEnd-trimStart)/editorVideo.speed;
  const seekPreview=(seconds:number)=>{if(sequencePreview.active){sequencePreview.control.seek(seconds*1000*editorVideo.speed);return;}if(previewReadOnly){if(videoRef.current)videoRef.current.currentTime=seconds;setCurrentTime(seconds);}else seekVideo(step==='trim'?seconds:trimStart+seconds*editorVideo.speed);};
  const previewTransport=<ClipPreviewTransport rendered={showingFinalRender} canPreviewRendered={Boolean(renderReady)} previewMode={previewOriginal?'original':showingFinalRender?'rendered':'edit'} onCompareMode={mode=>{stopAllPreviewPlayback();stopSoundOverlays();setPreviewOriginal(mode==='original');setPreferFinalPreview(mode==='rendered');if(mode==='rendered'&&!renderPreviewSrc)void loadRenderPreview().catch(()=>toast.error('Rendered preview could not load.'));}} safeAreas={showSafeAreas} onSafeAreas={()=>setShowSafeAreas(value=>!value)} details={`Format: ${previewOriginal?mediaAspectLabel(undefined,displayPreviewRatio):clipAspect}. Resolution: ${displayPreviewGeometry.width} x ${displayPreviewGeometry.height}. Frame rate: 30 frames per second. Duration: ${previewLength.toFixed(2)} seconds.`} playing={isPlaying} muted={isPreviewMuted} time={previewTime} duration={previewLength} disabled={!(showingFinalRender?renderPreviewSrc:videoSrc)} onToggle={()=>void togglePlayback()} onStop={()=>{stopAllPreviewPlayback();stopSoundOverlays();seekPreview(0);}} onRestart={()=>seekPreview(0)} onMute={()=>setIsPreviewMuted(value=>!value)} onFullscreen={()=>void requestPreviewFullscreen()} onSeek={seekPreview} seekReady={()=>!sequencePreview.active?!videoRef.current?.seeking:!sequencePreview.control.loading()&&!videoRef.current?.seeking} onScrubStart={()=>{stopAllPreviewPlayback();stopSoundOverlays();}} onScrubEnd={resume=>{if(resume)void togglePlayback();}}/>;
  const hasPendingEditorChanges=hasUnappliedChanges||timelinePendingEdits||Boolean(pendingAudioEdlRef.current);
  const applyChangesBlockReason=savingCheckpoint?'Applying changes...':t3LayoutBusy?'Preparing text layout...':t3LayoutError?'Resolve the text layout error first.':isRendering?'Wait for rendering to finish.':appendingMedia?'Wait for media import to finish.':unavailableSavedLayout?'Text editing is unavailable for this saved layout.':soundDesignBusy?'Wait for the audio operation to finish.':videoLoading||hydratedProjectId!==id?'Loading project...':null;
  const savedVersionMenu=(<>{clipCheckpoints.length>0&&<select aria-label="Restore saved clip version" className="clip-saved-versions h-7 w-full min-w-0 rounded-md border border-white/10 bg-white/[.025] px-2 text-xs font-normal text-muted-foreground [&>option]:bg-background [&>option]:text-muted-foreground" value="" disabled={savingCheckpoint||editsLocked} onChange={async event=>{const version=Number(event.target.value);if(!id||!version)return;try{await contentApi.restoreClipCheckpoint(id,version);window.location.reload();}catch(error){toast.error(error instanceof Error?error.message:'Could not restore version');}}}><option value="">Saved versions · {clipCheckpoints.length}</option>{[...clipCheckpoints].reverse().map(version=><option key={version.version} value={version.version}>Restore v{version.version} · {new Date(version.createdAt).toLocaleDateString()}</option>)}</select>}</>);
  const highlightVersionSave=hasPendingEditorChanges;
  const highlightRender=!hasPendingEditorChanges&&!renderReady;
  const polishVersionControls=(<div className="clip-version-controls grid min-w-0 gap-2"><EditorTooltip content="Save this version"><Button type="button" variant={highlightVersionSave?"brand-gradient":"outline"} className={cn("gap-1 px-2 text-xs",highlightVersionSave&&"shadow-sm shadow-primary/20")} disabled={savingCheckpoint||t3LayoutBusy||Boolean(t3LayoutError)||editsLocked||videoLoading||!specHydratedRef.current||(checkpointSaved&&!hasPendingEditorChanges)} onClick={()=>void saveCheckpoint()}>{savingCheckpoint?<Loader2 size={13} className="animate-spin"/>:<Save size={13}/>} {savingCheckpoint?'Saving...':checkpointSaved&&!hasPendingEditorChanges?'Saved':'Save version'}</Button></EditorTooltip>{savedVersionMenu}</div>);
  const projectControls=(isClipStudioV3?<section aria-label="Project actions" className={cn("clip-project-actions space-y-3",step==='polish'&&'is-polish')}>
<div className="flex min-w-0 items-center justify-between gap-2">{step==='polish'?<div className="flex min-w-0 flex-1 items-center gap-2"><h3 className="clip-polishing-title flex items-center gap-2 text-foreground"><Sparkles size={16} className="shrink-0 text-primary" aria-hidden="true"/>Clip Polish</h3>{isAlreadyPublished&&<span className="text-xs text-muted-foreground">Published</span>}</div>:(<div className="min-w-0 flex-1 border-l-2 border-primary/60 pl-2.5"><p className="clip-project-label text-xs font-medium text-muted-foreground">Current clip</p><h2 className="clip-project-title mt-1 break-words text-sm font-semibold leading-snug" title={title}>{title}</h2></div>)}<div className="flex shrink-0 items-center gap-1"><EditorTooltip content="Undo"><Button variant="ghost" size="icon-sm"  aria-label="Undo" disabled={editsLocked||!editorHistory.canUndo} onClick={editorHistory.undo}><Undo2 size={15}/></Button></EditorTooltip><EditorTooltip content="Redo"><Button variant="ghost" size="icon-sm"  aria-label="Redo" disabled={editsLocked||!editorHistory.canRedo} onClick={editorHistory.redo}><Redo2 size={15}/></Button></EditorTooltip></div></div>

{step==='trim'?<div className="clip-project-buttons grid grid-cols-2 gap-2">
<EditorTooltip content={applyChangesBlockReason??"Apply the current draft and stay in the editor"}><Button variant="outline" className="gap-1 px-2 text-xs"  disabled={Boolean(applyChangesBlockReason)||!hasPendingEditorChanges} onClick={()=>void applyEditorChanges()}>{savingCheckpoint?<Loader2 size={13} className="animate-spin"/>:<Save size={13}/>} {savingCheckpoint?'Applying...':'Apply Changes'}</Button></EditorTooltip>
<EditorTooltip content="Continue to Polish for final save and publish"><Button variant="brand-gradient" className="gap-1 px-2 text-xs" data-polish-action  disabled={savingCheckpoint||t3LayoutBusy||Boolean(t3LayoutError)||editsLocked||videoLoading} onClick={()=>{if(timelinePendingRef.current||hasUnappliedChanges){toast.message('Apply Changes before opening Polish.');return;}stopAllPreviewPlayback();mergeSearchParams({step:'polish'});}}>Polish <ChevronRight size={13}/></Button></EditorTooltip>
{hasPendingEditorChanges&&<span role="status" aria-live="polite" className="clip-apply-status col-span-2 flex items-center gap-1.5 text-muted-foreground"><span aria-hidden="true" className="h-1 w-1 shrink-0 rounded-full bg-current"/>{applyChangesBlockReason??'Changes pending'}</span>}
</div>:null}
{step!=='polish'&&savedVersionMenu}
</section>:(<div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2">
        <nav aria-label={isClipStudioV3?"Project controls":"Breadcrumb"} className="mr-auto flex min-w-0 items-center gap-2 text-xs"><button type="button" className="text-muted-foreground hover:text-foreground" onClick={()=>navigate('/create/clip')}>Clip Studio</button><span className="text-muted-foreground">/</span><span className="max-w-52 truncate font-medium" title={title}>{title}</span></nav>
        {isClipStudioV3&&<><Button variant="ghost" className="min-h-11" disabled={editsLocked||!editorHistory.canUndo} onClick={editorHistory.undo}><Undo2/>Undo</Button><Button variant="ghost" className="min-h-11" disabled={editsLocked||!editorHistory.canRedo} onClick={editorHistory.redo}><Redo2/>Redo</Button><Button variant="outline" className="min-h-11" disabled={videoLoading||savingCheckpoint||t3LayoutBusy||Boolean(t3LayoutError)||editsLocked} onClick={()=>void saveCheckpoint(true)}>{step==='trim'?'Save & Polish':'Save & review export'}</Button></>}
        {isClipStudioV3&&<><span className="text-xs tabular-nums text-muted-foreground">{clipAspect} · {`${clipOutputDimensions(clipAspect).width} × ${clipOutputDimensions(clipAspect).height}`} · 30 fps · {(clipOutputDurationMs(Math.round(trimStart*1000),Math.max(Math.round(trimStart*1000)+34,Math.round(trimEnd*1000)),editorVideo.speed)/1000).toFixed(2)}s</span><Button variant="ghost" className="min-h-11" aria-pressed={showSafeAreas} onClick={()=>setShowSafeAreas(value=>!value)}>Safe areas</Button><Button variant="ghost" className="min-h-11" disabled={videoLoading} onClick={()=>void requestPreviewFullscreen()}><Maximize size={14}/>Fullscreen</Button></>}
        {clipCheckpoints.length?<select aria-label="Restore saved clip version" value="" disabled={savingCheckpoint||editsLocked} className="h-8 max-w-36 rounded-md border border-white/10 bg-[#171923] px-2 text-[11px] [&>option]:bg-[#171923]" onChange={async event=>{const version=Number(event.target.value);if(!id||!version)return;try{await contentApi.restoreClipCheckpoint(id,version);window.location.reload();}catch(error){toast.error(error instanceof Error?error.message:'Could not restore version');}}}><option value="">Saved versions · {clipCheckpoints.length}</option>{[...clipCheckpoints].reverse().map(version=><option key={version.version} value={version.version}>Restore v{version.version} · {new Date(version.createdAt).toLocaleDateString()}</option>)}</select>:null}
        <Button type="button" variant="brand-gradient" className="min-h-11 gap-1.5" disabled={savingCheckpoint||t3LayoutBusy||Boolean(t3LayoutError)||editsLocked||videoLoading||!specHydratedRef.current||(checkpointSaved&&!timelinePendingEdits)} onClick={()=>void saveCheckpoint()}>{savingCheckpoint?<Loader2 size={13} className="animate-spin"/>:<Save size={13}/>} {savingCheckpoint?'Saving…':checkpointSaved&&!timelinePendingEdits?'Saved':'Save version'}</Button>
      </div>));
  const coachBanner=(<StudioPlanBanner
        className={isClipStudioV3?"clip-editor-coach":undefined}
        toolLabel="Clip Studio"
        categoryLabel={categoryLabel}
        niches={niches}
        hasWeekPlan={hasWeekPlan}
        dueToday={dueToday}
        onApplyDue={() => {
          const brief = applyDuePrompt()?.trim();
          if (!brief) {
            toast.message("No day brief available", {
              description: "Create or open a Creator Coach week plan first.",
            });
            return;
          }
          // Optional: user opted in — put today's plan into AI Coach Creator Context.
          setPrompt(brief.slice(0, 500));
          toast.success("Day brief applied to Creator Context", {
            description: isUserUploadClip
              ? "Edit the context if it doesn't match this footage, then Analyze again."
              : "Analyze again so Coach uses this brief for cuts and music.",
          });
        }}
        onRequestNicheChange={() => setNicheDialogOpen(true)}
        nicheDialogOpen={nicheDialogOpen}
        onNicheDialogOpenChange={setNicheDialogOpen}
        onConfirmNicheChange={confirmNicheChange}
      />);
  const editorSteps=(<nav aria-label="Clip workflow" className="clip-workflow flex w-full items-center gap-2 py-1">
          {(() => {
            const sourceDone = Boolean(id);
            const coachDone = step === "polish" || Boolean(finalTrim);
            const polishDone = isAlreadyPublished;
            const studioSteps: Array<{
              id: string;
              label: string;
              icon: typeof Film;
              active: boolean;
              done: boolean;
              clickable: boolean;
            }> = [
              {
                id: "upload",
                label: t("clip_editor.steps.upload", { defaultValue: "Clip ready" }),
                icon: Film,
                active: false,
                done: sourceDone,
                clickable: false,
              },
              {
                id: "trim",
                label: t("clip_editor.steps.trim", { defaultValue: "Coach & Edit" }),
                icon: BrainCircuit,
                active: step === "trim",
                done: coachDone,
                clickable: Boolean(id) && !editsLocked,
              },
              {
                id: "polish",
                label: t("clip_editor.steps.polish", { defaultValue: "Polish & Publish" }),
                icon: Sparkles,
                active: step === "polish",
                done: polishDone,
                clickable: Boolean(id) && !editsLocked,
              },
            ];
            return studioSteps.map((s, i) => {
              const completed=s.done&&(!s.active||(s.id==='polish'&&polishDone));
              const Icon=completed?CheckCircle2:s.icon;
              const status=completed?'Completed':s.active?'In progress':'Pending';
              const content=<><Icon size={15} className={cn('shrink-0',completed&&'text-emerald-300')}/><span className="clip-workflow-label flex min-w-0 flex-col"><span>{s.label}</span><small className={cn('clip-workflow-status',completed&&'is-complete')}>{status}</small></span></>;
              const className=cn('clip-workflow-step flex min-w-0 items-center gap-1.5 text-left',s.active?'is-current':s.done?'is-complete':'is-pending');
              return <div key={s.id} className={cn('flex min-w-0 items-center gap-2',i<studioSteps.length-1?'flex-1':'shrink')}>
                {s.clickable?<button type="button" aria-current={s.active?'step':undefined} aria-label={`${s.label}${s.active?' (current)':s.done?' (completed)':''}`} className={className} onClick={()=>{if(s.id==='polish'&&hasPendingEditorChanges){toast.message('Apply Changes before opening Polish.');return;}mergeSearchParams({step:s.id});}}>{content}</button>:<span className={className} aria-label={`${s.label}${s.done?' (completed)':''}`}>{content}</span>}
                {i<studioSteps.length-1&&<span aria-hidden="true" className={cn('clip-workflow-connector min-w-3 flex-1',s.done?'is-complete':'')}/>}
              </div>;
            });
          })()}
        </nav>);
  const polishControls=(<div
              className={cn(
                "clip-polish-controls relative flex flex-col gap-3 lg:pr-0",
                isClipStudioV3?"min-w-0":"lg:max-h-[calc(100dvh-4.75rem)] lg:overflow-y-auto lg:overscroll-contain",
              )}
            >
                <RenderLayerProgressBanner
                  rendering={editsLocked}
                  layers={renderLayers}
                  currentIndex={renderLayerIndex}
                  phase={renderLayerPhase}
                  message={renderDispatchMessage}
                  expanded={renderLayersExpanded}
                  onToggle={() => setRenderLayersExpanded((v) => !v)}
                  className="mb-1"
                />
              <div
                className={cn(
                  isClipStudioV3?"clip-polish-shell min-w-0 shrink-0 flex flex-col":"ui-card p-0 overflow-visible lg:border-border shrink-0 flex flex-col",
                  editsLocked && "pointer-events-none select-none opacity-55",
                )}
                inert={editsLocked || undefined}
                aria-disabled={editsLocked || undefined}
              >
                {!isClipStudioV3&&<>
                <div className="flex flex-wrap items-center gap-2 px-3 pt-3 pb-1">
                  <Badge variant="outline" className="bg-primary/5 border-primary/20 text-primary text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5">
                    {t('clip_editor.polish.polishing')}
                  </Badge>
                  {isAlreadyPublished ? (
                    <Badge variant="outline" className="bg-muted border-border text-muted-foreground text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5">
                      Published
                    </Badge>
                  ) : null}
                </div>
                </>}

                <Accordion
                  multiple
                  value={openPolishSections}
                  onValueChange={(value) => {
                    setOpenPolishSections(value);
                    if (value.length) setActivePolishTab(value[value.length - 1]!);
                  }}
                  className="w-full"
                >
                  <div className="clip-polish-section-list px-2 sm:px-3 py-2">
                    <AccordionItem value="details" className="clip-polish-section clip-information-section border border-border/50 rounded-xl mb-2 overflow-hidden px-2 sm:px-3">
                      <AccordionTrigger className="py-2.5 px-2 hover:no-underline rounded-lg bg-muted/35 hover:bg-muted/50 data-panel-open:bg-primary/10">
                        <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                          <Settings size={14} className="shrink-0" />
                          {t('clip_editor.polish.tabs.clip_information', {defaultValue:'Clip information'})}
                        </span>
                      </AccordionTrigger>
                      <AccordionContent className="clip-information-body space-y-3 pb-3 px-1 pt-2">
                      {/* Trim Summary */}
                      <div className="clip-polish-setting-group clip-trim-summary flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="flex size-7 shrink-0 items-center justify-center text-primary">
                            <ScissorsLineDashed size={24} strokeWidth={2} className="shrink-0" style={{width:24,height:24}} />
                          </div>
                          <div className="clip-trim-duration flex flex-col gap-0.5">
                            <span className="text-xs font-medium leading-4 text-muted-foreground">{t('clip_editor.polish.details.duration')}</span>
                            <span className="font-mono text-xs font-semibold leading-4">{formatTime(finalTrim?.start || 0)} - {formatTime(finalTrim?.end || DURATION)}</span>
                          </div>
                        </div>
                        <button
                          onClick={() => mergeSearchParams({ step: "trim" })}
                          className="ui-link-primary text-[10px] font-black"
                        >
                          {t('clip_editor.polish.details.trim', {defaultValue:'Trim'})}
                        </button>
                      </div>

                      {/* Title & Description */}
                      <div className="space-y-3">
                        {/* Creation Prompt (Optional Context for AI) */}
                        {composeEnabled && <div className="space-y-1.5">
                          <div className="clip-info-field-heading flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-1"><label htmlFor="clip-info-context">{t('clip_editor.polish.details.context_label')}</label><EditorTooltip content={t('clip_editor.polish.details.context_help')}><button type="button" aria-label="About creative context" className="clip-info-help"><Info size={12}/></button></EditorTooltip></div>
                            <span className={cn(
                              "clip-info-counter tabular-nums transition-colors",
                              prompt.length >= 180 ? "text-amber-500" : "text-muted-foreground"
                            )}>
                              {prompt.length}/200
                            </span>
                          </div>
                          <Input
                            id="clip-info-context"
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value.slice(0, 200))}
                            placeholder={t('clip_editor.polish.details.context_placeholder')}
                            className="h-10 bg-muted/20 border-border rounded-md text-xs font-medium"
                          />
                        </div>}

                        <div className="space-y-1.5">
                          <div className="clip-info-field-heading flex items-center justify-between gap-2">
                            <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                              <label htmlFor="clip-info-title">{t('clip_editor.polish.details.clip_title')}</label>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={generateAITitle}
                                    disabled={isGeneratingTitle}
                                    data-compact-action className="clip-info-ai-action flex items-center gap-1.5 text-primary disabled:opacity-50"
                                  >
                                    {isGeneratingTitle ? (
                                      <Loader2 size={12} className="animate-spin" />
                                    ) : (
                                      <Sparkles size={12} />
                                    )}
                                    {t('clip_editor.polish.details.suggest_title', {defaultValue:'Suggest title'})}
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent side="right">
                                  {t('clip_editor.polish.details.title_tooltip')}
                                </TooltipContent>
                              </Tooltip>
                            </div>
                            <span className={cn(
                              "clip-info-counter tabular-nums",
                              title.length > 70 ? "text-orange-500" : "text-muted-foreground"
                            )}>
                              {title.length}/80
                            </span>
                          </div>
                          <Input
                            id="clip-info-title"
                            value={title}
                            onChange={(e) => setTitle(e.target.value.slice(0, 80))}
                            placeholder={t('clip_editor.polish.details.title_placeholder')}
                            className="h-12 bg-muted/30 border-border rounded-md text-sm font-medium"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="clip-info-field-heading flex items-center justify-between gap-2">
                            <label htmlFor="clip-info-caption">{t('clip_editor.polish.details.post_caption', {defaultValue:'Post caption'})}</label>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => void generateAICaption()}
                                  disabled={isGeneratingCaption || !title}
                                  data-compact-action className="clip-info-ai-action flex items-center gap-1.5 text-primary disabled:opacity-50"
                                >
                                  {isGeneratingCaption ? (
                                    <Loader2 size={12} className="animate-spin" />
                                  ) : (
                                    <Sparkles size={12} />
                                  )}
                                  {t('clip_editor.polish.details.suggest_caption', {defaultValue:'Suggest caption'})}
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent side="right">
                                {t('clip_editor.polish.details.caption_tooltip')}
                              </TooltipContent>
                            </Tooltip>
                          </div>
                          <Textarea
                            id="clip-info-caption"
                            value={description}
                            onChange={(e) => {
                              const next = e.target.value;
                              const extracted = next.match(/#[\p{L}\p{N}_]+/gu) ?? [];
                              if (extracted.length) {
                                const cleaned = next
                                  .replace(/#[\p{L}\p{N}_]+/gu, ' ')
                                  .replace(/[ \t]+\n/g, '\n')
                                  .replace(/\n{3,}/g, '\n\n')
                                  .replace(/[ \t]{2,}/g, ' ')
                                  .trim();
                                setDescription(cleaned);
                                setHashtags((prev) => {
                                  const merged = [...prev];
                                  for (const raw of extracted) {
                                    const tag = raw.startsWith('#') ? raw : `#${raw}`;
                                    if (!merged.some((h) => h.toLowerCase() === tag.toLowerCase())) {
                                      merged.push(tag);
                                    }
                                  }
                                  return merged.slice(0, 30);
                                });
                                return;
                              }
                              setDescription(next);
                            }}
                            placeholder={t('clip_editor.polish.details.caption_placeholder')}
                            rows={4}
                            className="bg-muted/30 border-border rounded-md text-sm font-medium resize-none"
                          />

                          <AnimatePresence>
                            {aiSuggestions.length > 0 && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="mt-3 space-y-2 overflow-hidden"
                              >
                                <p className="clip-info-suggestion-label">{t('clip_editor.polish.details.ai_suggestions_label')}</p>
                                <div className="grid gap-2">
                                  {aiSuggestions.map((suggestion, idx) => (
                                    <Button
                                      key={idx}
                                      variant="outline"
                                      onClick={() => {
                                        setDescription(suggestion);
                                        setAiSuggestions([]);
                                      }}
                                      className="clip-info-suggestion flex w-full items-start justify-between gap-3 rounded-md border-border bg-background/40 text-left whitespace-normal"
                                    >
                                      <span className="min-w-0 flex-1">{suggestion}</span><span className="shrink-0 text-[11px] font-medium text-primary">Use</span>
                                    </Button>
                                  ))}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* Hashtags — chips only here; caption body stays tag-free */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <label htmlFor="clip-info-hashtags">
                              {t('clip_editor.polish.details.hashtags', { defaultValue: 'Hashtags' })}
                            </label>
                            {hashtags.length > 0 ? (
                              <span className="clip-info-counter tabular-nums text-muted-foreground">
                                {hashtags.length} tag{hashtags.length === 1 ? '' : 's'}
                              </span>
                            ) : null}
                          </div>
                          {hashtags.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {hashtags.map((tag) => (
                                <Badge
                                  key={tag}
                                  variant="secondary"
                                  className="gap-1 text-[10px] cursor-pointer"
                                  onClick={() => setHashtags((prev) => prev.filter((h) => h !== tag))}
                                >
                                  {tag}
                                  <span className="opacity-60">×</span>
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[10px] text-muted-foreground leading-snug">
                              Add tags to help people discover your clip.
                            </p>
                          )}
                          <Input
                            id="clip-info-hashtags"
                            value={hashtagDraft}
                            onChange={(e) => setHashtagDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === ",") {
                                e.preventDefault();
                                addHashtagFromDraft();
                              }
                            }}
                            onBlur={addHashtagFromDraft}
                            placeholder={t('clip_editor.polish.details.hashtags_placeholder', { defaultValue: 'Add #hashtag and press Enter' })}
                            className="h-10 bg-muted/30 border-border rounded-md text-xs"
                          />
                        </div>

                        {/* Generate hooks (moved from Captions) */}
                        <div className="space-y-3 pt-2 border-t border-border/50">
                          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                            <label htmlFor="clip-active-hook" className="text-xs font-medium text-muted-foreground">{t("clip_editor.polish.details.active_hook", {defaultValue:"Active hook (on-clip)"})}</label>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              data-compact-action
                              className="shrink-0 gap-1.5 rounded-md px-1.5 text-xs font-medium text-primary hover:bg-primary/5"
                              aria-busy={isGeneratingHooks}
                              disabled={!id || isGeneratingHooks}
                              onClick={async () => {
                                if (!id) return;
                                setIsGeneratingHooks(true);
                                try {
                                  await saveClipEditToServer();
                                  const res = await contentApi.generateClipHooks(id);
                                  const next = res.hooks || [];
                                  setHookOptions(next);
                                  setSelectedHookOptionIndex(null);
                                  toast.success(
                                    t("clip_editor.polish.details.hooks_ready", {
                                      defaultValue:
                                        "{{count}} hooks ready — tap one to replace the on-clip hook",
                                      count: next.length,
                                    }),
                                  );
                                } catch (err) {
                                  toast.error("Hook generation failed", {
                                    description: formatClipApiError(err),
                                  });
                                } finally {
                                  setIsGeneratingHooks(false);
                                }
                              }}
                            >
                              {isGeneratingHooks ? <Loader2 className="animate-spin" size={14} /> : <Sparkles size={14} />}
                              <span>
                                {hookOptions.length
                                  ? t("clip_editor.polish.details.refresh_hooks", {
                                      defaultValue: "Refresh hooks",
                                    })
                                  : t("clip_editor.polish.details.generate_hooks", {
                                      defaultValue: "Generate hooks",
                                    })}
                              </span>
                            </Button>
                          </div>
                          <div className="space-y-2" id="clip-hooks-editor">
                            <Input
                              id="clip-active-hook"
                              value={topText}
                              onChange={(e) => {
                                const text = e.target.value.slice(0, 50);
                                setTopText(text);
                                setSelectedHookOptionIndex(null);
                                if (hooks.length) {
                                  const next = [...hooks];
                                  next[0] = { ...next[0]!, text: text.slice(0, 80) };
                                  setHooks(next);
                                } else if (text.trim()) {
                                  setHooks([
                                    {
                                      text: text.slice(0, 80),
                                      startMs: Math.round((finalTrim?.start ?? trimStart) * 1000),
                                      durationMs: 2800,
                                      styleId: memeCaptionStyle,
                                    },
                                  ]);
                                }
                              }}
                              placeholder={t("clip_editor.polish.details.active_hook_placeholder", {
                                defaultValue: "Hook shown on the clip",
                              })}
                              className="h-9 text-xs"
                            />
                          </div>
                          {hookOptions.length > 0 ? (
                            <div className="space-y-2">
                              <label className="text-[10px] font-bold text-muted-foreground">
                                {t("clip_editor.polish.details.pick_hook", {
                                  defaultValue: "Pick a hook (replaces Coach / active)",
                                })}
                              </label>
                              <div className="space-y-1.5">
                                {hookOptions.map((h, idx) => {
                                  const active =
                                    selectedHookOptionIndex === idx ||
                                    (selectedHookOptionIndex == null &&
                                      topText.trim().toLowerCase() === h.text.trim().toLowerCase());
                                  return (
                                    <button
                                      key={`${h.text}-${idx}`}
                                      type="button"
                                      onClick={() => {
                                        const text = h.text.trim().slice(0, 80);
                                        setSelectedHookOptionIndex(idx);
                                        setTopText(text.slice(0, 50));
                                        setHooks([
                                          {
                                            ...h,
                                            text,
                                            styleId: h.styleId || memeCaptionStyle,
                                          },
                                        ]);
                                        toast.message(
                                          t("clip_editor.polish.details.hook_applied", {
                                            defaultValue: "Hook updated on the clip",
                                          }),
                                        );
                                      }}
                                      className={cn(
                                        "w-full text-left rounded-lg border px-3 py-2 text-xs transition-colors",
                                        active
                                          ? "border-primary/50 bg-primary/10 text-foreground"
                                          : "border-border bg-background/30 text-foreground/80 hover:border-primary/35 hover:bg-primary/5",
                                      )}
                                    >
                                      <span className="flex items-center justify-between gap-2">
                                        <span className="font-medium leading-snug">{h.text}</span>
                                        {active ? (
                                          <span className="shrink-0 text-[11px] font-medium text-primary">
                                            {t("clip_editor.polish.details.hook_selected", {
                                              defaultValue: "Active",
                                            })}
                                          </span>
                                        ) : (
                                          <span className="shrink-0 text-[11px] font-medium text-muted-foreground">
                                            {t("clip_editor.polish.details.use_hook", {
                                              defaultValue: "Use",
                                            })}
                                          </span>
                                        )}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ) : null}
                          <label className="flex flex-col gap-1.5 text-xs font-medium border border-border/40 rounded-lg px-3 py-2">
                            <span className="flex items-center justify-between gap-3">
                              <span>{t('clip_editor.polish.details.cut_silence', { defaultValue: 'Cut dead air' })}</span>
                              <input
                                type="checkbox"
                                checked={silenceEnabled}
                                onChange={(e) => setSilenceEnabled(e.target.checked)}
                              />
                            </span>
                            <span className="text-[10px] font-normal text-muted-foreground leading-snug">
                              Trims quiet edges during rendering. The exported video may be shorter than the editor preview.
                            </span>
                          </label>
                        </div>
                      </div>
                      </AccordionContent>
                    </AccordionItem>

                    {!isClipStudioV3&&(<AccordionItem value="meme" className="border border-border/50 rounded-xl mb-2 overflow-hidden px-2 sm:px-3">
                      <AccordionTrigger className="py-2.5 px-2 hover:no-underline rounded-lg bg-muted/35 hover:bg-muted/50 data-panel-open:bg-primary/10">
                        <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                          <Type size={14} className="shrink-0" />
                          {t('clip_editor.polish.tabs.meme', { defaultValue: 'Typography' })}

                        </span>
                      </AccordionTrigger>
                      <AccordionContent className="space-y-6 pb-4 px-1 pt-3">

                      <div className="space-y-6">
                        {!t3Authorized ? (
                          <p className="text-[11px] text-muted-foreground leading-relaxed">
                            Smart Typography is turned off in this environment (kill switch). Authoring
                            preview still works; save/export of canonical layout requires the environment
                            feature to be enabled.
                          </p>
                        ) : (
                          <p className="text-[11px] text-muted-foreground leading-relaxed">
                            {t("clip_editor.polish.meme.drag_hint")}
                          </p>
                        )}
                        <div className="space-y-4">
                          <CanonicalTypographyControls
                            draft={t3Composition}
                            aspect={clipAspect}
                            durationMs={t3DurationMs}
                            playheadMs={t3PlayheadMs}
                            busy={t3LayoutBusy}
                            error={t3LayoutError}
                            onChange={onT3CompositionChange}
                            onPatchActive={onT3PatchActive}
                          />

                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={!id || isTranscribing}
                              onClick={async () => {
                                if (!id) return;
                                setIsTranscribing(true);
                                try {
                                  await contentApi.transcribeClip(id);
                                  toast.message("Transcription queued", {
                                    description: "Word timings appear after the job completes.",
                                  });
                                  let ready = false;
                                  for (let i = 0; i < 16; i++) {
                                    await new Promise((r) => setTimeout(r, 2500));
                                    const item = await contentApi.getOwnedContentById(id, { suppressErrorLog: true });
                                    if (typeof item.clipEditSpec?.transcript === "string") {
                                      setTranscriptPreview(item.clipEditSpec.transcript);
                                      toast.success(
                                        item.clipEditSpec.transcript.trim()
                                          ? "Transcript ready"
                                          : "No speech detected",
                                      );
                                      ready = true;
                                      break;
                                    }
                                  }
                                  if (!ready) {
                                    toast.message("Still processing", {
                                      description: "Transcription is taking longer — try again in a minute.",
                                    });
                                  }
                                } catch (err) {
                                  toast.error("Transcribe failed", {
                                    description: formatClipApiError(err),
                                  });
                                } finally {
                                  setIsTranscribing(false);
                                }
                              }}
                            >
                              {isTranscribing ? <Loader2 className="animate-spin" size={14} /> : <Type size={14} />}
                              <span className="ml-1">Transcribe</span>
                            </Button>
                          </div>

                          {transcriptPreview ? (
                            <p className="text-[11px] text-muted-foreground line-clamp-3 border border-border/40 rounded-lg p-2 bg-muted/20">
                              {transcriptPreview}
                            </p>
                          ) : null}

                        <div className="p-4 bg-primary/5 rounded-xl border border-primary/10">
                          <div className="flex items-center gap-2 mb-2">
                            <Sparkles size={14} className="text-primary" />
                            <p className="text-[10px] font-bold text-foreground">{t('clip_editor.polish.meme.pro_tip')}</p>
                          </div>
                          <p className="text-[11px] text-muted-foreground leading-relaxed">
                              Typography overlays, hooks, BGM, and silence cuts burn into the exported MP4 on Download/Render — not just this preview.
                          </p>
                          </div>
                        </div>
                      </div>
                      </AccordionContent>
                    </AccordionItem>)}

                    <AccordionItem value="audio" className="clip-polish-section border border-border/50 rounded-xl mb-2 overflow-hidden px-2 sm:px-3">
                      <AccordionTrigger className="py-2.5 px-2 hover:no-underline rounded-lg bg-muted/35 hover:bg-muted/50 data-panel-open:bg-primary/10">
                        <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                          <Music size={14} className="shrink-0" />
                          {t('clip_editor.polish.tabs.audio')}
                        </span>
                      </AccordionTrigger>
                      <AccordionContent className="clip-polish-audio space-y-3 pb-3 px-1 pt-2">
                      {/* Master Volume */}
                      <div className="clip-polish-setting-group p-4 bg-primary/5 rounded-xl border border-primary/20 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 shrink-0 rounded-md bg-primary/10 text-primary flex items-center justify-center">
                              <Zap size={14} fill="currentColor" />
                            </div>
                            <div>
                              <p className="text-[13px] font-bold">{t('clip_editor.polish.audio.final_output')}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <EditorTooltip content="Clip and music levels while playing"><span role="img" aria-label="Clip and music levels" className="inline-flex h-4 items-end"><MixMeterBars compact
                          videoRef={videoRef}
                          bgmRef={mixBgmRef}
                          tap={step === "polish"}
                          animate={isPlaying && step === "polish"}
                          videoKey={videoSrc}
                          bgmKey={selectedTrackId}
                        /></span></EditorTooltip>
                            <span className="text-[10px] sm:text-xs font-mono font-bold text-primary">{Math.round((isMasterMuted ? 0 : masterVolume) * 100)}%</span>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setIsMasterMuted(!isMasterMuted)}
                              className="h-7 w-7 hover:bg-primary/10 rounded-lg"
                            >
                              {isMasterMuted || masterVolume === 0 ? <VolumeX size={16} className="text-destructive" /> : <Volume2 size={16} />}
                            </Button>
                          </div>
                        </div>
                        <div className="p-0">
                          <Slider
                            min={0}
                            max={1.5}
                            step={0.01}
                            value={[isMasterMuted ? 0 : masterVolume]}
                            onValueChange={(v) => {
                              const val = Array.isArray(v) ? v[0] : v;
                              setMasterVolume(val);
                              if (isMasterMuted) setIsMasterMuted(false);
                            }}
                            className="w-full"
                          />
                          <p className="text-[10px] text-muted-foreground leading-relaxed">
                            {t("clip_editor.polish.audio.mix_hint", {
                              defaultValue:
                                "Controls the volume of the full mix.",
                            })}
                          </p>

                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3">
                        {/* Clip Volume */}
                        <div className="clip-polish-setting-group space-y-2 p-4 rounded-xl border bg-muted/30 border-border/50">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
                                <Scissors size={14} />
                              </div>
                              <div>
                                <span className="text-xs font-bold text-foreground">
                                  {t('clip_editor.polish.audio.original_clip')}
                                </span>
                                {isAnimateClip&&<p className="text-xs text-muted-foreground">{t('clip_editor.polish.audio.animate_no_source',{defaultValue:'This clip may have no recorded audio.'})}</p>}

                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-mono text-muted-foreground">{Math.round((isClipMuted ? 0 : clipVolume) * 100)}%</span>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => {
                                  const next = !isClipMuted;
                                  setIsClipMuted(next);
                                  if (soundDesignOwnsOriginal && !syncingFromSrcRef.current) {
                                    soundOriginalSyncRef.current?.setFromLinear(
                                      next ? 0 : clipVolume,
                                      next,
                                    );
                                  }
                                }}
                                className="hover:bg-muted rounded-md"
                              >
                                {isClipMuted || clipVolume === 0 ? <VolumeX size={14} className="text-destructive" /> : <Volume2 size={14} />}
                              </Button>
                            </div>
                          </div>
                          <Slider
                            min={0}
                            max={1}
                            step={0.01}
                            value={[isClipMuted ? 0 : clipVolume]}
                            onValueChange={(v) => {
                              const val = Array.isArray(v) ? v[0] : v;
                              setClipVolume(val);
                              if (isClipMuted) setIsClipMuted(false);
                              if (soundDesignOwnsOriginal && !syncingFromSrcRef.current) {
                                soundOriginalSyncRef.current?.setFromLinear(val, val <= 0);
                              }
                            }}
                            className="w-full"
                          />
                        </div>

                        {/* Music Volume */}
                        <div
                          className={cn(
                            "clip-polish-setting-group space-y-2 p-4 rounded-xl border",
                            soundDesignOwnsAmbience
                              ? "bg-muted/20 border-border/40"
                              : "bg-muted/30 border-border/50",
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
                                <Music size={14} />
                              </div>
                              <div>
                                <span className="text-xs font-bold text-foreground">
                                  {t('clip_editor.polish.audio.bg_music')}
                                </span>
                                {soundDesignOwnsAmbience ? (
                                  <p className="text-[9px] font-medium text-teal-700 dark:text-teal-300/90">
                                    Music only; ambience is separate.
                                  </p>
                                ) : null}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-mono text-muted-foreground">{Math.round((isMusicMuted ? 0 : musicVolume) * 100)}%</span>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => {
                                  const next = !isMusicMuted;
                                  if(isClipStudioV3&&selectedTrackId){changeLibraryMusic(selectedTrackId,musicVolume,next);return;}
                                  setIsMusicMuted(next);

                                  soundMusicSyncRef.current?.setMuted(next);
                                }}
                                className="hover:bg-muted rounded-md"
                                disabled={!selectedTrackId && !soundDesignMixActive}
                              >
                                {isMusicMuted || musicVolume === 0 ? <VolumeX size={14} className="text-destructive" /> : <Volume2 size={14} />}
                              </Button>
                            </div>
                          </div>
                          <Slider
                            min={0}
                            max={1}
                            step={0.01}
                            value={[isMusicMuted ? 0 : musicVolume]}
                            onValueChange={(v) => {
                              const val = Array.isArray(v) ? v[0] : v;
                              if(isClipStudioV3&&selectedTrackId){changeLibraryMusic(selectedTrackId,val,val<=.0001);return;}
                              setMusicVolume(val);
                              const muted = val <= 0.0001;
                              if (isMusicMuted !== muted) setIsMusicMuted(muted);
                              soundMusicSyncRef.current?.setMuted(muted);
                            }}
                            className="w-full"
                            disabled={!selectedTrackId && !soundDesignMixActive}
                          />

                        </div>
                      </div>

                      {/* Music Selection */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-[10px] font-bold text-muted-foreground leading-none">{t('clip_editor.polish.audio.sound_library')}</span>
                          <span className="text-[10px] font-bold text-primary leading-none">{t('clip_editor.polish.audio.previews')}</span>
                        </div>
                        <div className="flex gap-2 items-center">
                          <Select
                            value={selectedTrackId || "none"}
                            items={BGM_SELECT_ITEMS}
                            onValueChange={(v) => {
                              if (isClipStudioV3) changeLibraryMusic(v==='none'?null:v);
                              if (v === "none") {
                                if(!isClipStudioV3)setSelectedTrackId(null);
                                stopPreview();
                                clearMixBgm();
                                applyPreviewMix();
                              } else if(!isClipStudioV3){
                                setSelectedTrackId(v);
                              }
                            }}
                          >
                            <SelectTrigger title={bgmSelectLabel(selectedTrackId)} className="clip-music-trigger h-10 w-full flex-1 min-w-0 text-xs bg-muted/30 border-border/50 rounded-lg">
                              <SelectValue placeholder="None">
                                {(value: string | null) =>
                                  value === "none" || !value ? "None" : bgmSelectLabel(value)
                                }
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent className="clip-music-menu" align="start" alignItemWithTrigger={false}>
                              <SelectItem className="clip-music-option" value="none" label="None">
                                None
                              </SelectItem>
                              {TRACKS.map((track) => (
                                <SelectItem
                                    key={track.id}
                                  value={track.id}
                                  className="clip-music-option"
                                  label={`${track.title} · ${track.genre}`}
                                  >
                                  <span className="clip-music-track-copy"><span className="clip-music-track-title">{track.title}</span><span className="clip-music-track-genre">{track.genre}</span></span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                                    <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={!selectedTrackId}
                            title="Preview this track without changing your clip's volume or mute settings."
                            onClick={() => handleTrackPreview(selectedTrackId)}
                            className="shrink-0"
                          >
                            {previewingTrackId === selectedTrackId ? (
                              <>
                                <Pause size={14} className="mr-1" /> {musicPreviewLoading?"Loading…":"Stop"}
                              </>
                            ) : (
                              <>
                                <Play size={14} className="mr-1" /> Preview
                              </>
                            )}
                                    </Button>
                            </div>
                        {previewingTrackId && (
                          <div className="h-1 w-full bg-muted rounded-full overflow-hidden">
                            <div className="h-full bg-primary transition-all" style={{ width: `${previewProgress}%` }} />
                        </div>
                        )}
                        {TRACKS.find(track=>track.id===selectedTrackId)?.license==='CC0-1.0'&&<span className="block text-[11px] leading-4 text-muted-foreground">Free to use · {TRACKS.find(track=>track.id===selectedTrackId)?.artist}</span>}
                      </div>
                      </AccordionContent>
                    </AccordionItem>

                    <AccordionItem value="enhance" className="clip-polish-section border border-border/50 rounded-xl mb-2 overflow-hidden px-2 sm:px-3">
                      <div className="clip-enhance-heading relative flex min-w-0 items-center">                      <AccordionTrigger className="py-2.5 px-2 hover:no-underline rounded-lg bg-muted/35 hover:bg-muted/50 data-panel-open:bg-primary/10">
                        <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                          <Sparkles size={14} className="shrink-0" />
                          {t('clip_editor.polish.tabs.enhance')}
                        </span>
                      </AccordionTrigger><EditorTooltip content={enhanceShowOriginal?'Showing original. Switch back to your edits.':'Compare with the original clip.'}><Button type="button" variant="ghost" size="sm" className="clip-compare-original absolute right-8 shrink-0 gap-1 text-xs" aria-label="Compare original clip" aria-pressed={enhanceShowOriginal} onClick={()=>setEnhanceShowOriginal(value=>!value)}><ArrowLeftRight size={13}/><span>{enhanceShowOriginal?'Original':'Edited'}</span></Button></EditorTooltip></div>
                      <AccordionContent className="space-y-6 pb-4 px-1 pt-3">
                      {/* Audio Enhancement Section */}
                      <div className="space-y-3">
                          <div className="flex items-center gap-2">
                            <Volume2 size={14} className="text-muted-foreground" />
                          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            {t("clip_editor.polish.enhance.audio_polish")}
                          </span>
                        </div>

                        <div
                          onClick={() => {
                            const next = !isNoiseReduced;
                            setIsNoiseReduced(next);
                            if (next && !isPlaying) void togglePlayback();
                          }}
                          className={cn(
                            "p-4 rounded-xl border transition-all cursor-pointer group",
                            isNoiseReduced
                              ? "bg-primary/5 border-primary/30 shadow-lg shadow-primary/5"
                              : "bg-muted/30 border-border hover:border-primary/20"
                          )}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-3">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <div className={cn(
                                    "w-10 h-10 rounded-lg flex items-center justify-center transition-colors",
                                    isNoiseReduced ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary"
                                  )}>
                                    <VolumeX size={18} />
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent side="right" className="max-w-[200px]">
                                  {t('clip_editor.polish.enhance.noise_reduction_tooltip')}
                                </TooltipContent>
                              </Tooltip>
                              <div>
                                <p className="text-sm font-bold">{t('clip_editor.polish.enhance.noise_reduction')}</p>
                                <p className="text-[10px] text-muted-foreground tracking-wider">{t('clip_editor.polish.enhance.voice_isolation')}</p>
                              </div>
                            </div>
                            <div className={cn(
                              "w-10 h-6 rounded-full relative transition-colors",
                              isNoiseReduced ? "bg-primary" : "bg-muted"
                            )}>
                              <motion.div
                                animate={{ x: isNoiseReduced ? 18 : 2 }}
                                className="absolute top-1 left-0 w-4 h-4 bg-primary-foreground rounded-full shadow-sm"
                              />
                            </div>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {isAnimateClip
                              ? t("clip_editor.polish.audio.animate_no_source", {
                                  defaultValue:
                                    "Animated clips often have no source audio — raise BGM or keep this low.",
                                })
                              : t("clip_editor.polish.enhance.audio_polish_hint", {
                                  defaultValue:
                                    "Cuts rumble and hiss and lifts the voice. Play, toggle this, then Compare original.",
                                })}
                          </p>
                        </div>
                      </div>

                      <Separator className="bg-border/50" />

                      {/* Visual Enhancement Section */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Wand2 size={14} className="text-muted-foreground shrink-0" />
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              {t("clip_editor.polish.enhance.visual_polish")}
                            </span>
                          </div>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = !isAutoColorEnabled;
                                  setIsAutoColorEnabled(next);
                                  if (next) setColorCorrection(75);
                                }}
                                data-compact-action
                                aria-pressed={isAutoColorEnabled}
                                className={cn(
                                  "inline-flex shrink-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium transition-colors",
                                  isAutoColorEnabled ? "text-primary" : "text-muted-foreground hover:text-primary"
                                )}
                              >
                                {isAutoColorEnabled?<CheckCircle2 size={13}/>:<Sparkles size={13}/>}
                                {t('clip_editor.polish.enhance.auto_correct',{defaultValue:'Auto color'})}
                              </button>
                            </TooltipTrigger>
                            <TooltipContent side="left">
                              {t('clip_editor.polish.enhance.auto_correct_tooltip')}
                            </TooltipContent>
                          </Tooltip>
                        </div>

                        <div className="clip-polish-setting-group space-y-4 p-4 bg-muted/30 rounded-xl border border-border">
                          <p className="text-[11px] text-muted-foreground leading-relaxed">
                            {t("clip_editor.polish.enhance.visual_polish_hint", {
                              defaultValue:
                                "Drag toward Vibrant — saturation and contrast update on the 9:16 preview immediately.",
                            })}
                          </p>
                          <div className="space-y-3">
                            <div className="flex justify-between items-center">
                              <span className="text-xs font-bold">{t('clip_editor.polish.enhance.smart_color')}</span>
                              <span className="text-xs font-mono font-bold text-primary">{colorCorrection}%</span>
                            </div>
                            <Slider
                              value={[colorCorrection]}
                              min={0}
                              max={100}
                              step={1}
                              onValueChange={(v) => {
                                const val = Math.round(firstSliderValue(v));
                                setColorCorrection(val);
                                if (val > 0) setIsAutoColorEnabled(false);
                              }}
                              className="w-full py-2"
                            />
                            <div className="flex justify-between text-[9px] font-bold text-muted-foreground tracking-tighter">
                              <span>{t('clip_editor.polish.enhance.natural')}</span>
                              <span>{t('clip_editor.polish.enhance.vibrant')}</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <Separator className="bg-border/50" />

                      {/* Transition Suggestions Section */}
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Zap size={16} className="text-muted-foreground" />
                            <span className="text-[10px] font-bold text-muted-foreground">{t('clip_editor.polish.enhance.transitions_title')}</span>
                          </div>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => void generateTransitionSuggestions()}
                                disabled={isGeneratingTransitions}
                                className="h-auto p-0 text-[10px] font-bold text-primary hover:bg-transparent"
                              >
                                {isGeneratingTransitions ? <Loader2 size={12} className="animate-spin mr-1.5" /> : <Sparkles size={12} className="mr-1.5" />}
                                {t('clip_editor.polish.enhance.analyze_clip')}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent side="left">
                              {t('clip_editor.polish.enhance.transitions_tooltip')}
                            </TooltipContent>
                          </Tooltip>
                        </div>

                        <div className="space-y-3">
                          {isGeneratingTransitions ? (
                            <div className="space-y-2">
                              {[1, 2, 3].map(i => (
                                <div key={i} className="h-12 bg-muted/50 animate-pulse rounded-lg border border-border/50" />
                              ))}
                            </div>
                          ) : transitionSuggestions.length > 0 ? (
                            <TransitionSuggestionControls suggestions={transitionSuggestions} duration={Math.max(.1,(trimEnd-trimStart)/editorVideo.speed)} disabled={editsLocked||t3LayoutBusy} onPreview={suggestion=>applyTransitionPreview(suggestion,false)} onAdd={request=>{stopAllPreviewPlayback();stopSoundOverlays();setRequestedTransition(request);}} onDismiss={index=>setTransitionSuggestions(previous=>previous.filter((_,i)=>i!==index))}/>
                          ) : (
                            <div className="p-6 border border-dashed border-border rounded-xl text-center space-y-3">
                              <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto text-muted-foreground">
                                <Layout size={20} />
                              </div>
                              <p className="text-xs text-muted-foreground font-medium">
                                {t('clip_editor.polish.enhance.no_transitions')}
                              </p>
                              <p className="text-[10px] text-muted-foreground px-2">
                                Suggestions load automatically on Polish. If empty, run AI Coach
                                analyze first, then tap Analyze Clip here.
                              </p>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-[10px] font-bold"
                                disabled={isGeneratingTransitions}
                                onClick={() => void generateTransitionSuggestions()}
                              >
                                {isGeneratingTransitions ? (
                                  <Loader2 size={12} className="animate-spin mr-1.5" />
                                ) : (
                                  <Sparkles size={12} className="mr-1.5" />
                                )}
                                {t('clip_editor.polish.enhance.analyze_clip')}
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>

                      {isClipStudioV3&&id?<PolishCreatorCoach contentId={id} context={prompt} durationSec={Math.max(.5,(trimEnd-trimStart)/editorVideo.speed)} signature={currentDraftSignatureRef.current} pending={hasPendingEditorChanges} disabled={editsLocked||savingCheckpoint||videoLoading}/>:<>
                      {/* AI Recommendations Footer */}
                      <div className="p-4 sm:p-5 bg-primary/5 rounded-xl border border-primary/10 relative overflow-hidden group">
                        <div className="absolute -top-2 -right-2 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                          <Sparkles size={80} className="text-primary" />
                        </div>
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-7 h-7 rounded-lg bg-primary/20 flex items-center justify-center text-primary">
                            <BrainCircuit size={14} />
                          </div>
                          <p className="text-[10px] font-bold">{t('clip_editor.polish.enhance.coach_title')}</p>
                        </div>
                        <p className="text-[11px] text-muted-foreground leading-relaxed italic relative z-10">
                          {coachAdvice?.context === prompt ? coachAdvice.advice : coachBeat
                            ? t("clip_editor.polish.enhance.coach_tip_pick", {
                                type: coachBeat.type,
                                time: formatTime(coachBeat.time),
                                duration: formatTime(enhanceClipWindow.duration),
                              })
                            : t("clip_editor.polish.enhance.coach_tip_empty", {
                                duration: formatTime(enhanceClipWindow.duration),
                              })}
                        </p>
                      </div>
                      </>}
                      </AccordionContent>
                    </AccordionItem>
                    {isClipStudioV3&&<>
                    <AccordionItem value="transform" className="clip-polish-section">
                      <AccordionTrigger className="py-2.5 px-2 hover:no-underline"><span className="flex items-center gap-2 text-primary"><SlidersHorizontal size={14} className="shrink-0"/>Transform, speed &amp; color</span></AccordionTrigger>
                      <AccordionContent className="pb-3 px-1 pt-2"><ClipVideoInspector embedded value={editorVideo} disabled={editsLocked} onChange={setEditorVideo}/></AccordionContent>
                    </AccordionItem>
                    <AccordionItem value="overlays" className="clip-polish-section">
                      <AccordionTrigger className="py-2.5 px-2 hover:no-underline"><span className="flex min-w-0 items-center gap-2 text-primary"><ImagePlus size={14} className="shrink-0"/><span>Image, logo &amp; motion overlays</span><small className="shrink-0 text-[11px] font-normal text-muted-foreground">{clipOverlays.length} / 4</small></span></AccordionTrigger>
                      <AccordionContent className="pb-3 px-1 pt-2"><ClipImageOverlayInspector embedded expanded={openPolishSections.includes('overlays')} layers={clipOverlays} durationMs={t3DurationMs} playheadMs={t3PlayheadMs} disabled={editsLocked} onChange={setClipOverlays}/></AccordionContent>
                    </AccordionItem>
                    </>}

                  </div>
                </Accordion>
              </div>

              <div className="hidden lg:flex flex-col space-y-3 pt-3 pb-2 shrink-0 border-t border-border/40">
                <div
                  className={cn(
                    "px-0 py-1 text-xs font-normal",
                    renderReady
                      ? "text-muted-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {isRendering && renderLayerPhase === "running"
                    ? `Rendering ${renderLayers[Math.min(renderLayerIndex, Math.max(0, renderLayers.length - 1))]?.label || "clip"}…`
                    : isRendering
                      ? "Rendering your edits into the MP4…"
                      : showingFinalRender
                        ? "Video ready to publish or download."
                        : renderReady
                          ? "Video ready to publish or download."
                          : "Render your latest changes before publishing."}
                </div>
                {isClipStudioV3&&polishVersionControls}
                <Button
                  size="default"
                  onClick={() => void handleSaveAndRender()}
                  disabled={isPublishing || isRendering || savingCheckpoint}
                  className={cn(
                    "w-full flex items-center justify-center gap-2 rounded-full font-bold transition-all h-11",
                    (isClipStudioV3?!highlightRender:renderReady)
                      ? "border border-border bg-muted/40 text-foreground hover:bg-muted"
                      : "shadow-lg shadow-primary/20 bg-primary hover:bg-primary-strong text-primary-foreground",
                  )}
                  variant={isClipStudioV3?(highlightRender?"brand-gradient":"outline"):renderReady?"outline":"default"}
                >
                  {isRendering ? (
                    <>
                      <Loader2 size={18} className="mr-1 animate-spin" />
                      {renderStatus === "processing" || renderStatus === "queued"
                        ? "Rendering…"
                        : "Saving…"}
                    </>
                  ) : (
                    <>
                      <Save size={18} className="mr-1" />
                      {renderReady ? "Re-render" : "Save & Render"}
                    </>
                  )}
                </Button>
                <SocialPublishTargets
                  selected={socialPlatforms}
                  onChange={setSocialPlatforms}
                  disabled={isPublishing || isAlreadyPublished || !renderReady}
                />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="block w-full">
                      <Button
                        size="default"
                        onClick={openPublishPreview}
                        disabled={isPublishing || isAlreadyPublished || !renderReady || isRendering}
                        className="clip-publish-action w-full flex items-center justify-center gap-2 rounded-xl text-base font-semibold transition-all h-11 disabled:opacity-60"
                        variant="outline"
                      >
                        {isPublishing ? (
                          <>
                            <span className="w-3.5 h-3.5 border-2 border-foreground border-t-transparent rounded-full animate-spin mr-2" />
                            Publishing...
                          </>
                        ) : (
                          <>
                            {isAlreadyPublished
                              ? "Already published"
                              : t("clip_editor.polish.actions.publish")}
                            {!isAlreadyPublished ? <ChevronRight size={18} /> : null}
                          </>
                        )}
                      </Button>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-[280px]">
                    {publishBlockedReason ||
                      (!renderReady ? renderGateMessage : "Publish the rendered MP4 to your feed.")}
                  </TooltipContent>
                </Tooltip>
                <Button
                  variant="outline"
                  size="default"
                  onClick={() => void handleRenderDownload()}
                  disabled={isPublishing || isRendering || !renderReady}
                  className="w-full rounded-full font-bold transition-all h-11 disabled:opacity-60"
                >
                  <Download size={18} className="mr-2" />
                  {t("clip_editor.polish.actions.download")}
                </Button>
              </div>

              {/* Mobile Sticky Footer */}
              <div className="lg:hidden space-y-3 pt-4 pb-28">
                <div
                  className={cn(
                    "rounded-xl border px-3 py-2 text-[11px] font-medium",
                    renderReady
                      ? "text-muted-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {isRendering && renderLayerPhase === "running"
                    ? `Rendering ${renderLayers[Math.min(renderLayerIndex, Math.max(0, renderLayers.length - 1))]?.short || "…"} · tap to expand status above`
                    : renderReady
                      ? "Video ready to publish or download."
                      : "Save & Render required before Publish or Download."}
                </div>
                <SocialPublishTargets
                  selected={socialPlatforms}
                  onChange={setSocialPlatforms}
                  disabled={isPublishing || isAlreadyPublished || !renderReady}
                />
              </div>
              <div className="lg:hidden fixed bottom-20 left-0 right-0 p-4 bg-background/95 backdrop-blur-xl border-t border-border z-50 animate-in fade-in slide-in-from-bottom-5 duration-300 shadow-soft-xl">
                <div className="max-w-md mx-auto grid grid-cols-6 gap-2">
                  <EditorTooltip content={renderReady ? "Download" : "Save & Render first"}><Button
                    onClick={() => void handleRenderDownload()}
                    className="col-span-1 rounded-xl border-border bg-muted/50 hover:bg-muted active:scale-95 disabled:opacity-50"
                    variant="outline"
                    size="icon-2xl"
                    disabled={isPublishing || isRendering || !renderReady}

                  >
                    <Download size={18} />
                  </Button></EditorTooltip>
                  {isClipStudioV3&&<div className="col-span-3">{polishVersionControls}</div>}
                  <Button
                    onClick={() => void handleSaveAndRender()}
                    className={cn(
                      "col-span-2 rounded-xl font-bold text-xs active:scale-95",
                      (isClipStudioV3?highlightRender:!renderReady) && "bg-primary text-primary-foreground",
                    )}
                    variant={isClipStudioV3?(highlightRender?"brand-gradient":"outline"):renderReady?"outline":"default"}
                    size="2xl"
                    disabled={isPublishing || isRendering || savingCheckpoint}
                  >
                    {isRendering ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <>
                        <Save size={14} className="mr-1 shrink-0" />
                        {renderReady ? "Re-render" : "Save & Render"}
                      </>
                    )}
                  </Button>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="col-span-3 block">
                        <Button
                          onClick={openPublishPreview}
                          size="2xl"
                          disabled={
                            isPublishing || isAlreadyPublished || !renderReady || isRendering
                          }
                          className="clip-publish-action w-full flex items-center justify-center gap-1.5 rounded-xl text-base font-semibold transition-all disabled:opacity-60"
                        >
                          {isPublishing
                            ? "Publishing..."
                            : isAlreadyPublished
                              ? "Published"
                              : t("clip_editor.polish.actions.publish")}
                          {!isAlreadyPublished && renderReady ? <ChevronRight size={16} /> : null}
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-[280px]">
                      {publishBlockedReason ||
                        (!renderReady ? renderGateMessage : "Publish the rendered MP4.")}
                    </TooltipContent>
                  </Tooltip>
                </div>
              </div>
            </div>);
  return (
    <div className={isClipStudioV3?cn('clip-studio-v3 clip-editor-workspace space-y-2',step==='polish'&&'clip-editor-polish'):'space-y-2'}>
{isClipStudioV3&&<nav aria-label="Breadcrumb" className="flex min-h-6 min-w-0 items-center gap-2 text-xs text-muted-foreground">
<button type="button" onClick={()=>navigate('/create/clip')} className="inline-flex shrink-0 items-center gap-2 hover:text-foreground"><ChevronLeft size={14}/>Clip Studio</button>
<span aria-hidden="true">/</span><span className="min-w-0 truncate" title={title}>{title}</span>
<span aria-hidden="true">/</span>{step==='polish'?<button type="button" disabled={editsLocked} onClick={()=>{if(!editsLocked){stopAllPreviewPlayback();mergeSearchParams({step:'trim'});}}} className="shrink-0 hover:text-foreground disabled:opacity-50">Editor</button>:<span aria-current="page" className="shrink-0 text-foreground">Editor</span>}
{step==='polish'&&<><span aria-hidden="true">/</span><span aria-current="page" className="shrink-0 text-foreground">Polish &amp; publish</span></>}
</nav>}
      <audio ref={mixBgmRef} preload="none" hidden />
      {step === "polish" ? (
        <MixGraphTap
          videoRef={videoRef}
          bgmRef={mixBgmRef}
          tap
          videoKey={videoSrc}
          bgmKey={selectedTrackId}
          wake={isPlaying}
          noiseReduced={isNoiseReduced && !enhanceShowOriginal}
        />
      ) : null}
      <SEO
        title="Advanced AI Video Clip Studio"
        description="AI Coach cuts, sound design, captions, and polish for short-form clips — then publish."
      />
      {!isClipStudioV3 && projectControls}
      {coachBanner}
      {unavailableSavedLayout&&<p role="status" className="rounded-lg border border-border bg-card p-3 text-sm text-muted-foreground">This saved advanced text layout is preserved in read-only mode. Advanced text editing must be available before this version can be changed.</p>}
        {/* Compact step strip — keep canvas / side panels as the focus */}
        {!isClipStudioV3 && editorSteps}

      {!isClipStudioV3&&id&&!videoLoading?<div className="grid items-start gap-2 md:grid-cols-2"><ClipVideoInspector value={editorVideo} disabled={editsLocked} onChange={setEditorVideo}/><ClipImageOverlayInspector layers={clipOverlays} durationMs={t3DurationMs} playheadMs={t3PlayheadMs} disabled={editsLocked} onChange={setClipOverlays}/></div>:null}

        <div
          className={cn(
            (!composeEnabled||isClipStudioV3&&manualCompose) && id
              ? isClipStudioV3?"grid gap-3 lg:grid-cols-[minmax(19rem,21rem)_minmax(0,1fr)] lg:items-start":"grid gap-4 lg:grid-cols-[minmax(17.5rem,22rem)_minmax(0,1fr)] lg:items-start"
              : undefined,
          )}
        >
          {isClipStudioV3&&manualCompose&&id&&<aside ref={leftPanelRef} className="clip-editor-left min-w-0 order-2 space-y-3 lg:order-1 lg:sticky lg:top-16 lg:max-h-[calc(100dvh-5rem)] lg:overflow-y-auto"><ClipMediaPanel projectId={id} sources={composeSources} disabled={editsLocked} onAppend={appendProjectMedia} onPreview={contentId=>{const source=composeSources.find(item=>item.contentId===contentId);if(source)void previewTimelineSource({...source,instanceId:source.instanceId??contentId},source.inMs);}}/><ClipSequenceCoach analysisBlocked={analysisBlocked} onPrepareAnalysis={prepareAnalysisPreview} prepareAnalysisLabel={step==='polish'?'Render preview':'Go to Polish'} sources={composeSources} joins={composeTransitions} speed={editorVideo.speed} onSeekTime={seconds=>{stopAllPreviewPlayback();stopSoundOverlays();setPreviewOriginal(false);setPreferFinalPreview(false);if(composeSources.length>1)sequencePreview.seek(seconds*1000*editorVideo.speed);else seekVideo(seconds*editorVideo.speed);}} contentId={id} context={prompt} onContext={setPrompt} durationSec={Math.max(.033,(trimEnd-trimStart)/editorVideo.speed)} disabled={editsLocked} beforeAnalyze={saveBeforeSoundDesign} onBusyChange={setSoundDesignBusy} initial={sequenceCoachAdvice} onAnalyzed={setSequenceCoachAdvice}/>{sequenceSoundDesignPanel}</aside>}
          {!composeEnabled && id ? (
            <aside
              ref={leftPanelRef}
              className={cn(
                "clip-editor-left min-w-0 order-2 lg:order-1 lg:sticky lg:top-16 lg:max-h-[calc(100dvh-4.75rem)] lg:overflow-y-auto lg:overscroll-contain lg:pr-0.5",
                editsLocked && "pointer-events-none select-none opacity-55",
              )}
            >
              <ClipCoachPanel
                id={id}
                context={prompt}
                onContext={(v) => {
                  if (editsLocked) return;
                  setPrompt(v.slice(0, 500));
                }}
                categoryLabel={categoryLabel}
                niches={niches}
                suggestedBrief={applyDuePrompt()}
                onApplySuggestedBrief={() => {
                  if (editsLocked) return;
                  const brief = applyDuePrompt()?.trim();
                  if (!brief) {
                    toast.message("No day brief available", {
                      description: "Create or open a Creator Coach week plan first.",
                    });
                    return;
                  }
                  setPrompt(brief.slice(0, 500));
                  toast.success("Day brief applied to Creator Context", {
                    description: "Re-analyze so Coach uses this brief for cuts and music.",
                  });
                }}
                duration={DURATION}
                layout="sidebar"
                captionFontId={captionFontId}
                onCaptionFontId={setCaptionFontId}
                captionStyle={
                  memeCaptionStyle === "kinetic_hormozi"
                    ? "kinetic_hormozi"
                    : "clean_subtitle"
                }
                onCaptionStyle={(style) => setMemeCaptionStyle(style)}
                save={async (opts) => {
                  const spec = buildClipEditSpec();
                  if (opts?.creatorContext != null) {
                    const ctx = opts.creatorContext.slice(0, 500);
                    spec.creatorContext = ctx;
                    spec.polishPrompt = ctx.slice(0, 200);
                    setPrompt(ctx);
                  }
                  return saveEditorDraft(id, spec);
                }}
                onBeats={(m) => {
                  setMarkers(m);
                }}
                onUnderstanding={(r) => {
                  setCoachAdvice({
                    context: r.creativeBrief.creatorContext,
                    advice:
                      r.creativeBrief.recommendations.slice(0, 2).join(" ") ||
                      r.creativeBrief.summary,
                  });
                  setCoachMeta({
                    mode: r.creativeBrief.mode,
                    contentType: r.creativeBrief.contentType,
                  });
                  const pack = resolveCoachImpactPack(
                    r.creativeBrief.mode,
                    r.creativeBrief.contentType,
                  );
                  // Preview impact immediately: mode BGM + junction transitions (not text-only).
                  setSelectedTrackId(pack.bgmTrackId);
                  const enhance = enhanceDefaultsFromBrief(
                    r.creativeBrief.contentType,
                    r.editPlan.captionStyle,
                    [
                      ...r.creativeBrief.recommendations,
                      ...r.editPlan.recommendations,
                    ],
                    r.creativeBrief.mode,
                  );
                  setIsNoiseReduced(enhance.noiseReduced);
                  if (enhance.colorCorrection > 0) {
                    setColorCorrection(enhance.colorCorrection);
                    setIsAutoColorEnabled(true);
                  }
                  setCropMode(enhance.cropMode);
                  setMemeCaptionStyle(enhance.captionStyle);
                  const fromSegs = transitionsFromCoachSegments(
                    r.editPlan.segments,
                    pack,
                    trimStart,
                    trimEnd,
                  );
                  const fromBeats = transitionsFromCoachBeats(
                    r.creativeBrief.moments,
                    trimStart,
                    trimEnd,
                  );
                  const suggestions = fromSegs.length ? fromSegs : fromBeats;
                  if (suggestions.length) {
                    setTransitionSuggestions(suggestions);
                    setAppliedTransitions(suggestions);
                  }
                }}
                onModeImpact={(impact) => {
                  setSelectedTrackId(impact.bgmTrackId);
                  if (impact.captionStyle) setMemeCaptionStyle(impact.captionStyle);
                  setCoachMeta((prev) => ({
                    mode: impact.mode,
                    contentType: prev?.contentType,
                  }));
                  if (impact.segments && impact.segments.length > 1) {
                    const pack = resolveCoachImpactPack(
                      impact.mode,
                      coachMeta?.contentType,
                    );
                    const fx = transitionsFromCoachSegments(
                      impact.segments,
                      pack,
                      trimStart,
                      trimEnd,
                    );
                    if (fx.length) {
                      setTransitionSuggestions(fx);
                      setAppliedTransitions(fx);
                    }
                  }
                  const trackTitle =
                    TRACKS.find((t) => t.id === impact.bgmTrackId)?.title ||
                    `Track ${impact.bgmTrackId}`;
                  toast.message(`${impact.label} · ${trackTitle}`, {
                    description:
                      "New BGM is selected now. Play the clip or Preview BGM to hear it. Re-analyze to rebuild which moments are kept.",
                  });
                }}
                onPreview={(payload: CoachPreviewPayload | null) => {
                  if (!payload) {
                    setCoachTextCuts(null);
                    setCoachStitchJoins([]);
                    setCoachViralApplied(false);
                    coachStitchPlayRef.current = false;
                    coachStitchIndexRef.current = 0;
                    return;
                  }
                  setCoachTextCuts(payload.textCuts ?? null);
                  setCoachStitchJoins(payload.joins ?? []);
                  coachStitchIndexRef.current = 0;
                  const style =
                    payload.captionStyle === "kinetic_hormozi"
                      ? "kinetic_hormozi"
                      : "clean_subtitle";
                  setMemeCaptionStyle(style);
                  if (payload.hookText.trim()) {
                    const hook = payload.hookText.trim().slice(0, 120);
                    setTopText(hook);
                    setHooks([
                      {
                        text: hook,
                        startMs: Math.round((payload.segments[0]?.start ?? 0) * 1000),
                        durationMs: 2800,
                        styleId: style,
                      },
                    ]);
                  } else {
                    setTopText("");
                    setHooks([]);
                  }
                  if (payload.contextText?.trim()) {
                    setBottomText(payload.contextText.trim().slice(0, 120));
                  } else {
                    setBottomText("");
                  }
                }}
                onApplied={(plan) => {
                  const segs = plan.segments;
                  setCoachViralApplied(true);
                  // Force a Coach-aware re-render on Download/Publish (invalidate stale polish).
                  setRenderStatus("idle");
                  setIsDirty(true);
                  // textCuts/joins already set by onPreview from Apply — keep that order.
                  setCoachTextCuts((prev) =>
                    prev?.length === segs.length
                      ? prev
                      : segs.map((s) => ({
                          start: s.start,
                          end: s.end,
                          show: true,
                        })),
                  );
                  if (segs.length > 0) {
                    const first = segs[0]!;
                    // Bounding window for UI only — playback uses coachTextCuts order.
                    const start = Math.min(...segs.map((s) => s.start));
                    const end = Math.max(...segs.map((s) => s.end));
                    if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
                      setTrimStart(Math.max(0, start));
                      setTrimEnd(Math.min(DURATION, end));
                    }
                    seekVideo(first.start);
                    coachStitchIndexRef.current = 0;
                  }
                  const style =
                    plan.captionStyle === "kinetic_hormozi"
                      ? "kinetic_hormozi"
                      : "clean_subtitle";
                  setMemeCaptionStyle(style);
                  if (plan.hookOverlay?.trim()) {
                    const hook = plan.hookOverlay.trim().slice(0, 120);
                    setTopText(hook);
                    setHooks([
                      {
                        text: hook,
                        startMs: Math.round((segs[0]?.start ?? 0) * 1000),
                        durationMs: 2800,
                        styleId: style,
                      },
                    ]);
                  } else {
                    setTopText("");
                    setHooks([]);
                  }
                  if (plan.contextOverlay?.trim()) {
                    setBottomText(plan.contextOverlay.trim().slice(0, 120));
                  } else {
                    setBottomText("");
                  }
                  const appliedPack = resolveCoachImpactPack(
                    coachMeta?.mode,
                    coachMeta?.contentType,
                  );
                  setSelectedTrackId(appliedPack.bgmTrackId);
                  // Preview flashes only at real keep-range junctions (not gap filler).
                  const junctionFx = transitionsFromCoachSegments(
                    segs,
                    appliedPack,
                    segs[0]?.start ?? trimStart,
                    segs[segs.length - 1]?.end ?? trimEnd,
                  );
                  if (junctionFx.length) {
                    setTransitionSuggestions(junctionFx);
                    setAppliedTransitions(junctionFx);
                  }
                  const trackTitle =
                    TRACKS.find((t) => t.id === appliedPack.bgmTrackId)?.title || "BGM";
                  toast.message("Viral edit locked", {
                    description:
                      segs.length > 1
                        ? `${segs.length} moments kept in your order + ${appliedPack.label} (${trackTitle}). Play or Preview final edit to hear the stitch; Download burns it.`
                        : `${appliedPack.label}: ${trackTitle} applied. Render burns trim, text, BGM into the MP4.`,
                  });
                }}
                seek={seekVideo}
                previewSegment={previewCoachSegment}
                previewStitch={previewCoachStitch}
                previewBgm={previewCoachBgm}
              />
              <div className="mt-4">
                <SoundDesignPanel
                  onAutomaticTransitions={isClipStudioV3&&composeSources.length>1?()=>{stopAllPreviewPlayback();stopSoundOverlays();setAutomaticAssistanceRequest(crypto.randomUUID());}:undefined}
                  analysisBlocked={analysisBlocked} onPrepareAnalysis={prepareAnalysisPreview} prepareAnalysisLabel={step==='polish'?'Render preview':'Go to Polish'}
                  onDraftChange={isClipStudioV3?stageAudioDraft:undefined}
                  originalAudioPreview={videoSrc?{url:videoSrc,startSec:trimStart}:undefined}
                  musicPreviewUrl={TRACKS.find(track=>track.id===selectedTrackId)?.url}
                  onBeforeAudition={()=>{stopAllPreviewPlayback();stopSoundOverlays();}}
                  previewMuted={isClipStudioV3&&isPreviewMuted}
                  beforeAction={isClipStudioV3?saveBeforeSoundDesign:undefined}
                  onBusyChange={isClipStudioV3?setSoundDesignBusy:undefined}
                  contentId={id}
                  durationSec={Math.max(0.033, (trimEnd - trimStart)/editorVideo.speed)}
                  creatorContext={prompt}
                  disabled={editsLocked}
                  reviewHostEl={soundReviewHost}
                  initialSoundDesign={effectiveSoundDesign}
                  libraryMusic={isClipStudioV3?libraryMusicProjection.music:undefined}
                  onApplied={(snapshot) => {
                    setSoundDesignMixActive(true);
                    if (snapshot) setPersistedSoundDesign(snapshot);
                  }}
                  onOriginalLevelChange={(linear, muted) => {
                    syncingFromSrcRef.current = true;
                    setClipVolume(linear);
                    setIsClipMuted(Boolean(muted) || linear < 0.0001);
                    queueMicrotask(() => {
                      syncingFromSrcRef.current = false;
                    });
                  }}
                  onMusicMuteChange={(muted) => {
                    setIsMusicMuted(Boolean(muted));

                  }}
                  onRegisterOriginalSync={(api) => {
                    soundOriginalSyncRef.current = api;
                  }}
                  onRegisterMusicSync={(api) => {
                    soundMusicSyncRef.current = api;
                  }}
                />
              </div>
            </aside>
          ) : null}

          <div className={cn("min-w-0", (!composeEnabled||isClipStudioV3&&manualCompose) && id && "order-1 lg:order-2")}>
<div className={isClipStudioV3?"grid min-w-0 items-start gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(19rem,22rem)]":undefined}><div className="min-w-0">
{isClipStudioV3&&<div className="clip-editor-steps mb-2">{editorSteps}</div>}

        {step === "trim" && (
          <div className="space-y-3 md:space-y-4">
            {/* Video Player Area */}
            <div data-clip-player className={cn("w-full space-y-1",isClipStudioV3&&"clip-timeline-player")} style={{"--clip-player-ratio":displayPreviewRatio} as React.CSSProperties}><div
              ref={trimPreviewRef}
              data-clip-preview
              className="bg-background rounded-xl overflow-hidden relative group shadow-soft-xl border border-border mx-auto w-full"
              style={{aspectRatio:displayPreviewRatio,maxWidth:`min(100%, calc(${previewOriginal&&displayPreviewRatio>=1?'64dvh':isClipStudioV3?'46dvh':'54dvh'} * ${displayPreviewRatio}))`}}
            >
              {previewGuides}
              {activePreviewSrc ? (
                <video
                  ref={videoRef}
                  key={sequencePreview.active?`sequence:${id}`:`${previewOriginal?'original':showingFinalRender?'rendered':'edit'}:${activePreviewSrc}`}
                  src={activePreviewSrc||undefined}
                  className="w-full h-full object-cover bg-black"
                  style={previewReadOnly?{objectPosition:'center',objectFit:'contain'}:{...previewFilterStyle,objectPosition:cropMode==='face'?'center 17.5%':'center'}}
                  playsInline
                  loop={previewReadOnly}
                  onLoadedMetadata={(e) => {
                    if(previewOriginal&&activePreviewSrc&&e.currentTarget.videoWidth>0&&e.currentTarget.videoHeight>0)setOriginalMediaGeometry({src:activePreviewSrc,width:e.currentTarget.videoWidth,height:e.currentTarget.videoHeight});
                    if(sequencePreview.active){sequencePreview.control.metadata(e.currentTarget);applyPreviewMix();return;}
                    e.currentTarget.playbackRate=previewReadOnly?1:editorVideo.speed;
                    const d = e.currentTarget.duration;
                    if(previewReadOnly){e.currentTarget.currentTime=0;setCurrentTime(0);if(showingFinalRender)setRenderPreviewDuration(d);else if(previewOriginal&&Number.isFinite(d)&&d>0)setDuration(d);applyPreviewMix();return;}
                    if (Number.isFinite(d) && d > 0) {
                      setDuration(d);
                      // Only clamp end to duration — never rewrite in-point after hydrate
                      if(!composeEnabled)setTrimEnd((prev) => Math.min(Math.max(prev, 1), d));
                      if (!specHydratedRef.current) {
                        setTrimStart(0);
                        setTrimEnd(Math.min(30, d));
                        specHydratedRef.current = true;setHydratedProjectId(id);
                      }
                      // Seek into trim window for preview
                      if (e.currentTarget.currentTime < trimStart) {
                        e.currentTarget.currentTime = trimStart;
                      }
                    }
                  }}
                  onTimeUpdate={(e) => {
                    if(sequencePreview.active){sequencePreview.control.tick(e.currentTarget);return;}
                    const t = e.currentTarget.currentTime;
                    setCurrentTime(t);
                    if(previewReadOnly)return;
                    if (isReviewingTrim) {
                      if (coachViralApplied && coachTextCuts && coachTextCuts.length > 0) {
                        // Stitch review: advance cuts, then start polish after the last moment.
                        const cuts = coachTextCuts;
                        const idx = Math.max(0, coachStitchIndexRef.current);
                        const total = cuts.reduce((n, c) => n + Math.max(0, c.end - c.start), 0);
                        let played = 0;
                        for (let i = 0; i < idx; i++) played += Math.max(0, cuts[i]!.end - cuts[i]!.start);
                        const cur = cuts[idx];
                        if (cur) played += Math.max(0, Math.min(cur.end, t) - cur.start);
                        setReviewProgress(
                          Math.min(100, Math.max(0, (played / Math.max(0.4, total)) * 100)),
                        );
                        coachStitchPlayRef.current = true;
                        const atLast =
                          idx >= cuts.length - 1 && cur && t >= cur.end - 0.08;
                        if (atLast && !reviewAdvanceLockRef.current) {
                          reviewAdvanceLockRef.current = true;
                          e.currentTarget.pause();
                          mixBgmRef.current?.pause();
                          setIsPlaying(false);
                          void startPolishing();
                          return;
                        }
                        tickCoachStitch(e.currentTarget, t);
                        return;
                      }
                      const span = Math.max(0.4, trimEnd - trimStart);
                      setReviewProgress(Math.min(100, Math.max(0, ((t - trimStart) / span) * 100)));
                      if (t >= trimEnd - 0.08 && !reviewAdvanceLockRef.current) {
                        reviewAdvanceLockRef.current = true;
                        e.currentTarget.pause();
                        void startPolishing();
                      }
                      return;
                    }
                    if (tickCoachStitch(e.currentTarget, t)) return;
                    if (t >= trimEnd - 0.05) {
                      e.currentTarget.currentTime = trimStart;
                      setCurrentTime(trimStart);
                      soundOverlayFiredRef.current.clear();
                      syncSoundOverlays(trimStart, true);
                      return;
                    }
                    syncSoundOverlays(t, !e.currentTarget.paused);
                  }}
                  onEnded={()=>{if(sequencePreview.active)sequencePreview.control.ended();}}
                  onError={()=>{if(sequencePreview.active)sequencePreview.control.fail();}}
                  onPlay={(e) => {
                    if(sequencePreview.active){applyPreviewMix();return;}
                    setIsPlaying(true);
                    syncSoundOverlays(e.currentTarget.currentTime, true);
                  }}
                  onPause={() => {
                    if(sequencePreview.active)return;
                    setIsPlaying(false);
                    syncSoundOverlays(0, false);
                  }}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-muted/30 text-xs text-muted-foreground">
                  {videoLoading ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading clip…
                    </span>
                  ) : (
                    "No media yet — re-upload if this stays empty"
                  )}
                </div>
              )}

              {!previewReadOnly&&id&&clipOverlays.length?<ClipImageOverlayPreview contentId={id} layers={clipOverlays} timeMs={t3PlayheadMs} durationMs={t3DurationMs}/>:null}

              {/* AI Coach / caption live preview — drag to reposition (same as Polish) */}
              <ClipTypographyOverlay
                finalRender={previewReadOnly}
                aspect={clipOutputDimensions(clipAspect).width/clipOutputDimensions(clipAspect).height}
                raw={canonicalTypographyRaw}
                safeInset={t3Composition.safeInset}
                timeMs={Math.max(0, (currentTime - trimStart) * 1000 / editorVideo.speed)}
                locked={editsLocked}
                enabled={canonicalTypography.active}
                interactive={canonicalTypography.active && !previewReadOnly && !editsLocked && !t3LayoutBusy && !isPlaying}
                layers={t3Composition.layers.map((layer) => ({
                  id: layer.id,
                  positionX: layer.positionX,
                  verticalAnchor: layer.verticalAnchor,
                  startMs: layer.startMs,
                  endMs: layer.endMs,
                  fontSize: layer.fontSize,
                  text: layer.text,
                  lineCount: Math.max(1, layer.text.split('\n').length),
                }))}
                activeLayerId={t3Composition.activeLayerId}
                onSelectLayer={layerId=>{stopAllPreviewPlayback();stopSoundOverlays();onT3SelectLayer(layerId);}}
                onPositionChange={onT3PositionChange}
              />
              {!previewReadOnly&&!editsLocked &&
              !canonicalTypography.active &&
              (topText || hooks[0]?.text) &&
              coachOverlayOnCut(currentTime, coachTextCuts) ? (
                <DraggableCaptionOverlay
                  text={topText || hooks[0]?.text || ""}
                  xPct={topOverlay.x}
                  yPct={topOverlay.y}
                  onChange={(x, y) => setTopOverlay({ x, y })}
                  fontFamily={clipCaptionFontCss(captionFontId)}
                  stageRef={trimPreviewRef}
                  label="Hook text on clip"
                  color={captionTextColor}
                />
              ) : null}
              {!previewReadOnly&&!editsLocked &&
              !canonicalTypography.active &&
              bottomText &&
              coachOverlayOnCut(currentTime, coachTextCuts) ? (
                <DraggableCaptionOverlay
                  text={bottomText}
                  xPct={bottomOverlay.x}
                  yPct={bottomOverlay.y}
                  onChange={(x, y) => setBottomOverlay({ x, y })}
                  fontFamily={clipCaptionFontCss(captionFontId)}
                  stageRef={trimPreviewRef}
                  label="Context text on clip"
                  color={captionTextColor}
                />
              ) : null}

              {/* Auto-play indicator */}
              <div className="absolute top-4 left-4 md:top-6 md:left-6 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
                <div className="flex items-center gap-2 px-3 py-1.5 bg-popover/80 backdrop-blur-xl rounded-full border border-border">
                  <div className="w-1.5 h-1.5 bg-primary rounded-full animate-pulse" />
                  <span className="text-[9px] md:text-[10px] font-bold text-foreground">{t('clip_editor.player.live_preview')}</span>
                </div>
              </div>

              <div className={isClipStudioV3?"hidden":"absolute inset-0 flex items-center justify-center"}>
                <motion.div
                  initial={false}
                  animate={{ scale: isPlaying ? 0.9 : 1, opacity: isPlaying ? 0 : 1 }}
                  className="pointer-events-none"
                >
                  <Button
                    size="icon-2xl"
                    variant="secondary"
                    className="md:size-20 bg-popover/80 backdrop-blur-xl rounded-full text-foreground border border-border shadow-soft-xl"
                    onClick={() => {
                      void togglePlayback();
                    }}
                  >
                    <Play size={28} fill="currentColor" className="ml-1" />
                  </Button>
                </motion.div>
              </div>

              {/* Tap to Play — under caption overlays so text stays draggable */}
              <div
                className="absolute inset-0 z-10 cursor-pointer"
                onClick={() => void togglePlayback()}
              />

              {/* Controls Overlay */}
              <div className={cn(isClipStudioV3&&"hidden","absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/95 via-black/50 to-transparent opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-300 pointer-events-none",isClipStudioV3?"z-10":"z-30")}>
                <div className="space-y-4 pointer-events-auto">
                  {/* Miniature Progress Bar */}
                  <div className="h-1 w-full bg-foreground/20 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-primary"
                      style={{ width: `${(currentTime / DURATION) * 100}%` }}
                      layoutId="playerProgress"
                    />
                  </div>

                  <div className="flex items-center justify-between text-foreground flex-wrap gap-3">
                    <div className="flex items-center gap-2 md:gap-4 flex-wrap">
                      {/* Play/Pause */}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => void togglePlayback()}
                        className="md:size-9 hover:bg-muted rounded-full text-foreground"
                        aria-label={isPlaying ? t('clip_editor.player.pause') : t('clip_editor.player.play')}
                      >
                        {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
                      </Button>

                      {/* Volume Control */}
                      <div className="flex items-center gap-2 md:gap-3">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setIsClipMuted(!isClipMuted)}
                          className="md:size-9 hover:bg-muted rounded-full text-foreground"
                          aria-label={isClipMuted ? t('clip_editor.player.unmute') : t('clip_editor.player.mute')}
                          aria-pressed={isClipMuted}
                        >
                          {isClipMuted || clipVolume === 0 ? <VolumeX size={18} className="text-destructive" /> : <Volume2 size={18} />}
                        </Button>
                        <div className="hidden sm:flex w-24 items-center">
                          <Slider
                            min={0}
                            max={1}
                            step={0.01}
                            value={[isClipMuted ? 0 : clipVolume]}
                            onValueChange={(v) => {
                              const val = Array.isArray(v) ? v[0] : v;
                              setClipVolume(val);
                              if (isClipMuted) setIsClipMuted(false);
                            }}
                            className="w-full"
                            aria-label={t('clip_editor.player.adjust_volume')}
                          />
                        </div>
                      </div>

                      {/* Time Display */}
                      <div className="flex items-center gap-2 px-2 md:px-3 py-1 bg-muted/50 backdrop-blur-md rounded-lg border border-border" aria-label={t('clip_editor.player.playback_time')}>
                        <span className="text-[10px] md:text-xs font-bold font-mono tabular-nums tracking-tight" aria-current="time">
                          {formatTime(currentTime)}
                        </span>
                        <span className="text-[9px] md:text-[10px] font-bold text-foreground/40" aria-hidden="true">/</span>
                        <span className="text-[10px] md:text-xs font-bold font-mono tabular-nums tracking-tight text-foreground/60">
                          {formatTime(DURATION)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setTrimStart(0);
                          setTrimEnd(DURATION);
                          setCurrentTime(0);
                        }}
                        className="flex items-center gap-1.5 hover:bg-muted rounded-lg text-[9px] md:text-[10px] font-bold tracking-wider text-foreground"
                        aria-label={t('clip_editor.player.reset_trim')}
                      >
                        <RotateCcw size={12} className="md:w-3.5 md:h-3.5" />
                        <span className="hidden xs:inline">{t('clip_editor.player.reset_trim')}</span>
                      </Button>
                      <Button variant="ghost" size="icon-sm" className="md:size-9 hover:bg-muted rounded-full text-foreground" onClick={()=>void requestPreviewFullscreen()} aria-label={t('clip_editor.player.fullscreen')}>
                        <Maximize size={18} />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </div>{isClipStudioV3&&previewTransport}</div>

            {/* Clip trim filmstrip / precision trim */}
            <div className={cn("ui-card p-4 md:p-8 space-y-6 relative overflow-hidden",isClipStudioV3&&"hidden")}>
              <AnimatePresence>
                {(isScanning || isSuggestingTrim) && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-background/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-6"
                  >
                    <div className="w-full max-w-sm space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-primary">
                          <Wand2 size={18} className="animate-pulse" />
                          <span className="text-xs md:text-sm font-bold">{isSuggestingTrim ? t('clip_editor.trim.calculating') : t('clip_editor.trim.scanning')}</span>
                        </div>
                        <span className="text-xs font-mono font-bold text-foreground">{scanningProgress}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${scanningProgress}%` }}
                          className="h-full bg-primary shadow-[0_0_15px_rgba(var(--primary),0.5)]"
                        />
                      </div>
                      <p className="text-[10px] text-center text-muted-foreground font-medium tracking-wider leading-relaxed">
                        {isSuggestingTrim ? t('clip_editor.trim.action_moments') : t('clip_editor.trim.analyzing_cues')}
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Clock size={14} />
                    <span className="text-[10px] font-bold">{t('clip_editor.trim.timeline_trimmer')}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          size="default"
                          onClick={scanHighlights}
                          disabled={isScanning || isSuggestingTrim}
                          className="gap-2 bg-primary/5 text-primary border-primary/20 hover:bg-primary/10 transition-all text-[10px] font-bold disabled:opacity-50"
                        >
                          <Search size={12} />
                          {t('clip_editor.trim.ai_scan')}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-[240px]">
                        {categoryLabel
                          ? t("clip_editor.trim.ai_scan_tooltip_niche", { category: categoryLabel })
                          : t("clip_editor.trim.ai_scan_tooltip")}
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          size="default"
                          onClick={suggestSmartTrim}
                          disabled={isScanning || isSuggestingTrim}
                          className="gap-2 bg-brand-secondary/10 text-brand-secondary border-brand-secondary/20 hover:bg-brand-secondary/20 transition-all text-[10px] font-bold disabled:opacity-50"
                        >
                          <Scissors size={12} />
                          {t('clip_editor.trim.ai_smart_trim')}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top">
                        {t('clip_editor.trim.ai_smart_trim_tooltip')}
                      </TooltipContent>
                    </Tooltip>
                  </div>

                  {/* Precision Trim Slider */}
                  <div className="flex-1 min-w-[200px] flex items-center gap-3 px-4 py-2 bg-muted/50 rounded-lg border border-border">
                    <div className="space-y-1 flex-1">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[9px] font-bold text-muted-foreground">{t('clip_editor.trim.precision_trim')}</span>
                        <Badge variant="outline" className="text-[8px] h-4 py-0 font-bold tracking-wider tabular-nums">
                          {formatSpan(trimStart, trimEnd)}
                        </Badge>
                      </div>
                      <Slider
                        min={0}
                        max={DURATION}
                        step={0.1}
                        value={[trimStart, trimEnd]}
                        onValueChange={(val) => {
                          if (Array.isArray(val) && val.length === 2) {
                            if (val[1] - val[0] >= 1) { // Min 1s duration
                              setTrimStart(val[0]);
                              setTrimEnd(val[1]);
                              // Sync playhead if out of bounds
                              if (currentTime < val[0]) setCurrentTime(val[0]);
                              if (currentTime > val[1]) setCurrentTime(val[1]);
                            }
                          }
                        }}
                        className="w-full"
                      />
                    </div>
                  </div>
                </div>

                {/* Zoom Controls */}
                <div className="flex items-center gap-2 bg-muted/50 p-1 rounded-md border border-border self-start md:self-auto">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setZoomLevel(Math.max(1, zoomLevel - 0.5))}
                    className="md:size-8 text-muted-foreground hover:text-primary transition-all"
                  >
                    <ZoomOut size={12} />
                  </Button>
                  <div className="w-16 md:w-24 px-1 md:px-2">
                    <Slider
                      value={[zoomLevel]}
                      min={1}
                      max={5}
                      step={0.1}
                      onValueChange={(v) => {
                        const val = Array.isArray(v) ? v[0] : v;
                        setZoomLevel(val);
                      }}
                    />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setZoomLevel(Math.min(5, zoomLevel + 0.5))}
                    className="md:size-8 text-muted-foreground hover:text-primary transition-all"
                  >
                    <ZoomIn size={12} />
                  </Button>
                  <Separator orientation="vertical" className="h-4 mx-1" />
                  <span className="text-[9px] md:text-[10px] font-mono font-bold text-muted-foreground w-6 md:w-8 text-center text-primary">
                    {zoomLevel.toFixed(1)}x
                  </span>
                </div>

                <div className="text-[10px] font-mono text-muted-foreground hidden md:block">
                  {DURATION.toFixed(1)}s {t('clip_editor.player.total')}
                </div>
              </div>

              <div className="relative">
                {/* Time Markers */}
                <div className="flex justify-between text-[9px] font-mono text-muted-foreground mb-2 px-1">
                  {[0, 0.25, 0.5, 0.75, 1].map(p => (
                    <span key={p}>{formatTime(DURATION * p)}</span>
                  ))}
                </div>

                <div
                  ref={scrollContainerRef}
                  className="relative overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-lg border border-border no-scrollbar touch-pan-x"
                >
                  <div
                    ref={timelineRef}
                    style={{ width: `${zoomLevel * 100}%` }}
                    className="relative h-16 md:h-[4.5rem] bg-muted group/timeline cursor-pointer min-w-full transition-[width] duration-300 ease-out"
                    onClick={(e) => {
                      if (isDragging) return;
                      const rect = timelineRef.current?.getBoundingClientRect();
                      if (rect) {
                        const newTime = ((e.clientX - rect.left) / rect.width) * DURATION;
                        seekVideo(Math.max(0, Math.min(DURATION, newTime)));
                      }
                    }}
                  >
                    {/* Waveform Visualization */}
                    <div className="absolute inset-0 bottom-2 flex items-center justify-between gap-[2px] px-4 pointer-events-none">
                      {waveformData.map((height, i) => {
                        const time = (i / waveformData.length) * DURATION;
                        const isWithinTrim = time >= trimStart && time <= trimEnd;
                        const isPlayed = currentTime > time;

                        return (
                          <div
                            key={i}
                            className={cn(
                              "w-1 rounded-full transition-all duration-500",
                              isWithinTrim
                                ? (isPlayed ? "bg-primary/60" : "bg-primary shadow-[0_0_10px_rgba(var(--color-primary),0.3)]")
                                : "bg-muted-foreground/20"
                            )}
                            style={{
                              height: `${Math.max(18, height * 0.7)}%`,
                              opacity: isWithinTrim ? 1 : 0.4
                            }}
                          />
                        );
                      })}
                    </div>

                    {selectedTrackId ? (
                      <div
                        className="absolute bottom-0 h-1.5 rounded-sm bg-brand-secondary/70 z-20 pointer-events-none"
                        style={{
                          left: `${(trimStart / DURATION) * 100}%`,
                          width: `${((trimEnd - trimStart) / DURATION) * 100}%`,
                        }}
                        title={TRACKS.find((t) => t.id === selectedTrackId)?.title || "BGM"}
                      />
                    ) : null}

                    {/* AI Markers */}
                    {markers.map((marker, i) => (
                      <EditorTooltip content={`${t(`clip_editor.trim.markers.${marker.label}`, { defaultValue: marker.label.replace(/_/g, " ") })} · ${formatTime(marker.time)} — ${t(`clip_editor.trim.marker_roles.${marker.label}`, { defaultValue: beatPurpose(marker.label) })}`}><button
                        type="button"
                        key={`${marker.label}-${i}`}
                        className="absolute inset-y-0 z-10 w-10 -translate-x-1/2 group/marker"
                        style={{ left: `${(marker.time / Math.max(0.5, DURATION)) * 100}%` }}

                        onClick={(e) => {
                          e.stopPropagation();
                          seekVideo(marker.time);
                        }}
                      >
                        <span className="absolute inset-y-1 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-primary shadow-[0_0_8px_rgba(var(--color-primary),0.6)]" />
                        <span className="absolute top-1 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-0.5">
                          <Zap size={12} className="text-primary fill-primary drop-shadow" />
                          <span className="max-w-[4.75rem] truncate rounded-md border border-primary/50 bg-background px-1.5 py-0.5 text-[10px] font-bold capitalize leading-none text-foreground shadow-md">
                            {t(`clip_editor.trim.markers.${marker.label}`, {
                              defaultValue: marker.label.replace(/_/g, " "),
                            })}
                          </span>
                        </span>
                      </button></EditorTooltip>
                    ))}

                    {/* AI Suggested Trim Range */}
                    {suggestedTrim && (
                      <motion.div
                        initial={{ opacity: 0, scaleY: 0.8 }}
                        animate={{ opacity: 1, scaleY: 1 }}
                        className="absolute inset-y-0 bg-brand-secondary/5 border-2 border-brand-secondary/30 border-dashed z-20"
                        style={{
                          left: `${(suggestedTrim.start / DURATION) * 100}%`,
                          right: `${100 - (suggestedTrim.end / DURATION) * 100}%`
                        }}
                      >
                        <div className="absolute -top-6 left-1/2 -translate-x-1/2 flex flex-col items-center">
                          <div className="bg-brand-secondary text-brand-secondary-foreground text-[8px] font-bold px-1.5 py-0.5 rounded-t">
                            {t('clip_editor.trim.ai_suggestion')}
                          </div>
                          <div className="bg-brand-secondary/20 backdrop-blur-sm border border-brand-secondary/30 px-2 py-0.5 rounded-b flex items-center gap-1">
                            <Sparkles size={8} className="text-brand-secondary" />
                            <span className="text-[9px] font-bold text-brand-secondary">
                              {formatTime(suggestedTrim.end - suggestedTrim.start)}
                            </span>
                          </div>
                        </div>

                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTrimStart(suggestedTrim.start);
                            setTrimEnd(suggestedTrim.end);
                            setSuggestedTrim(null);
                          }}
                          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-brand-secondary hover:bg-brand-secondary-strong text-brand-secondary-foreground text-[9px] font-bold shadow-lg"
                        >
                          {t('clip_editor.trim.apply_ai_trim')}
                        </Button>
                      </motion.div>
                    )}

                    {/* Trim Range Overlay */}
                    <motion.div
                      layout
                      transition={{ type: "spring", bounce: 0, duration: 0.2 }}
                      className="absolute inset-y-0 bg-primary/10 border-x-2 border-primary/50"
                      style={{
                        left: `${(trimStart / DURATION) * 100}%`,
                        right: `${100 - (trimEnd / DURATION) * 100}%`
                      }}
                    >
                      {/* Floating Duration Label */}
                      <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-card/90 backdrop-blur-sm px-2 py-0.5 rounded-md shadow-sm border border-border flex items-center gap-1.5 pointer-events-none">
                        <Clock size={10} className="text-primary" />
                        <span className="text-[9px] font-bold text-foreground">
                          {formatSpan(trimStart, trimEnd)}
                        </span>
                      </div>
                    </motion.div>

                    {/* Start Handle */}
                    <motion.div
                      layout
                      transition={{ type: "spring", bounce: 0, duration: 0.2 }}
                      className="absolute inset-y-0 z-30 flex items-center"
                      style={{ left: `${(trimStart / DURATION) * 100}%` }}
                    >
                      <div
                        onMouseDown={(e) => { e.stopPropagation(); setIsDragging("start"); }}
                        onTouchStart={(e) => { e.stopPropagation(); setIsDragging("start"); }}
                        className={cn(
                          "w-10 h-16 md:w-6 md:h-14 bg-primary rounded-md -translate-x-1/2 cursor-ew-resize flex flex-col items-center justify-center shadow-xl transition-all touch-none border-2 border-primary-foreground/20",
                          isDragging === "start" ? "scale-110 ring-4 ring-primary/20 brightness-110" : "hover:scale-105"
                        )}
                      >
                        <div className="w-1 h-4 bg-primary-foreground/40 rounded-full mb-1" />
                        <GripVertical size={10} className="text-primary-foreground/80" />
                        <div className="w-1 h-4 bg-primary-foreground/40 rounded-full mt-1" />
                      </div>

                      <AnimatePresence>
                        {isDragging === "start" && (
                          <motion.div
                            initial={{ opacity: 0, y: 10, scale: 0.9 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 10, scale: 0.9 }}
                            className="absolute bottom-full mb-4 -translate-x-1/2 bg-primary text-primary-foreground text-[10px] font-black px-2 py-1.5 rounded-md shadow-[0_10px_30px_rgba(var(--primary),0.4)] border border-primary-strong whitespace-nowrap z-50 flex items-center gap-1.5"
                          >
                            <Clock size={10} />
                            {formatTime(trimStart)}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>

                    {/* End Handle */}
                    <motion.div
                      layout
                      transition={{ type: "spring", bounce: 0, duration: 0.2 }}
                      className="absolute inset-y-0 z-30 flex items-center"
                      style={{ left: `${(trimEnd / DURATION) * 100}%` }}
                    >
                      <div
                        onMouseDown={(e) => { e.stopPropagation(); setIsDragging("end"); }}
                        onTouchStart={(e) => { e.stopPropagation(); setIsDragging("end"); }}
                        className={cn(
                          "w-10 h-16 md:w-6 md:h-14 bg-primary rounded-md -translate-x-1/2 cursor-ew-resize flex flex-col items-center justify-center shadow-xl transition-all touch-none border-2 border-primary-foreground/20",
                          isDragging === "end" ? "scale-110 ring-4 ring-primary/20 brightness-110" : "hover:scale-105"
                        )}
                      >
                        <div className="w-1 h-4 bg-primary-foreground/40 rounded-full mb-1" />
                        <GripVertical size={10} className="text-primary-foreground/80" />
                        <div className="w-1 h-4 bg-primary-foreground/40 rounded-full mt-1" />
                      </div>

                      <AnimatePresence>
                        {isDragging === "end" && (
                          <motion.div
                            initial={{ opacity: 0, y: 10, scale: 0.9 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 10, scale: 0.9 }}
                            className="absolute bottom-full mb-4 -translate-x-1/2 bg-primary text-primary-foreground text-[10px] font-black px-2 py-1.5 rounded-md shadow-[0_10px_30px_rgba(var(--primary),0.4)] border border-primary-strong whitespace-nowrap z-50 flex items-center gap-1.5"
                          >
                            <Clock size={10} />
                            {formatTime(trimEnd)}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>

                    {/* Playhead */}
                    <motion.div
                      layout
                      transition={{ type: "spring", bounce: 0, duration: 0.1 }}
                      className="absolute inset-y-0 z-40 w-0.5 bg-primary-foreground shadow-[0_0_10px_rgba(var(--primary-rgb),0.8)] pointer-events-none"
                      style={{ left: `${(currentTime / DURATION) * 100}%` }}
                    >
                      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3 h-3 bg-primary-foreground rounded-full shadow-lg" />
                      {/* Draggable playhead handle */}
                    <div
                        onMouseDown={(e) => { e.stopPropagation(); setIsDragging("playhead"); }}
                        onTouchStart={(e) => { e.stopPropagation(); setIsDragging("playhead"); }}
                        className="absolute -top-2 left-1/2 -translate-x-1/2 w-8 h-8 md:w-6 md:h-6 bg-foreground/20 hover:bg-foreground/40 rounded-full cursor-grab active:cursor-grabbing pointer-events-auto flex items-center justify-center transition-colors touch-none"
                      >
                        <div className="w-2.5 h-2.5 bg-primary-foreground rounded-full shadow-lg" />
                      </div>
                    </motion.div>
                  </div>
                </div>
              </div>

              {markers.length > 0 ? (
                <div className="mt-3 space-y-2 rounded-xl border border-primary/15 bg-primary/5 p-3">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="text-[10px] font-bold text-primary">
                        {t("clip_editor.trim.scan_results", {
                          defaultValue: "Highlight beats (optional)",
                        })}
                      </p>
                      <p className="text-[10px] text-muted-foreground leading-relaxed">
                        {t("clip_editor.trim.scan_help", {
                          defaultValue:
                            "Optional timeline pins only — not the Coach cut list. Click a beat to jump there; drag handles snap to them. Coach Analyze still builds the multi-cut plan + BGM.",
                        })}
                      </p>
                  </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="shrink-0 h-8 text-[10px] font-bold"
                      onClick={() => {
                        const window = trimWindowFromBeats(markers, DURATION);
                        if (!window) return;
                        setTrimStart(window.start);
                        setTrimEnd(window.end);
                        seekVideo(window.start);
                        toast.success(
                          t("clip_editor.trim.trim_to_beats_done", {
                            defaultValue: "Keep range set from opening beat to close",
                          }),
                        );
                      }}
                    >
                      {t("clip_editor.trim.trim_to_beats", {
                        defaultValue: "Set keep range from first â†’ last beat",
                      })}
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {markers.map((marker, i) => (
                      <EditorTooltip content={t(`clip_editor.trim.marker_roles.${marker.label}`, {
                          defaultValue: beatPurpose(marker.label),
                        })}><button
                        type="button"
                        key={`${marker.label}-chip-${i}`}
                        onClick={() => seekVideo(marker.time)}

                        className="inline-flex flex-col items-start gap-0.5 rounded-lg border border-primary/20 bg-background px-2 py-1.5 text-left hover:bg-primary/10"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-primary">
                          <Zap size={10} className="fill-primary" />
                          {t(`clip_editor.trim.markers.${marker.label}`, {
                            defaultValue: marker.label.replace(/_/g, " "),
                          })}
                          <span className="font-mono text-muted-foreground">{formatTime(marker.time)}</span>
                        </span>
                        <span className="text-[9px] text-muted-foreground font-medium leading-snug max-w-[160px]">
                          {t(`clip_editor.trim.marker_roles.${marker.label}`, {
                            defaultValue: beatPurpose(marker.label),
                          })}
                        </span>
                      </button></EditorTooltip>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-[10px] text-muted-foreground">
                  {t("clip_editor.trim.scan_empty", {
                    defaultValue:
                      "Optional. AI Scan only marks moments on the timeline for trimming. Prefer AI Coach Analyze when you want cuts, BGM, and transitions.",
                  })}
                </p>
              )}

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-4 md:pt-3">
                <div className="flex flex-col gap-2 bg-muted/20 p-3 rounded-xl md:bg-transparent md:p-0">
                  <p className="text-[10px] text-muted-foreground">{t('clip_editor.trim.trim_help')}</p>
                  <div className="flex items-center justify-around md:justify-start gap-4 md:gap-6">
                    <div className="space-y-0.5">
                      <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wide">{t('clip_editor.trim.keep_from')}</p>
                      <p className="text-sm md:text-base font-display font-bold text-foreground tabular-nums">{formatTime(trimStart)}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wide">{t('clip_editor.trim.keep_to')}</p>
                      <p className="text-sm md:text-base font-display font-bold text-foreground tabular-nums">{formatTime(trimEnd)}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wide">{t('clip_editor.trim.clip_length')}</p>
                      <p className="text-sm md:text-base font-display font-bold text-foreground tabular-nums">
                        {formatSpan(trimStart, trimEnd)}
                      </p>
                    </div>
                  </div>
                </div>
                <Button
                  onClick={() => void handleApplyTrim()}
                  size="default"
                  className="rounded-full shadow-lg shadow-primary/20 flex items-center justify-center gap-2 active:scale-95 font-bold w-full md:w-auto h-11 px-6"
                >
                  {t('clip_editor.trim.apply_continue')}
                  <ChevronRight size={18} />
                </Button>
              </div>
            </div>

            {sequenceTimeline}
            {/* AI Sound Design Review — after trim timeline */}
            <div
              ref={setSoundReviewHost}
              className="w-full min-w-0 empty:hidden"
              data-sound-review-host="trim"
            />
          </div>
        )}

        {step === "polish" && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-2"
          >
            {!isClipStudioV3&&<>
            <div className="flex items-center justify-between px-1">
              <Button
                variant="ghost"
                size="sm"
                disabled={editsLocked}
                onClick={() => {
                  if (editsLocked) return;
                  mergeSearchParams({ step: "trim" });
                }}
                className="flex items-center gap-2 -ml-2 h-8 text-muted-foreground hover:text-foreground transition-all group active:scale-95"
              >
                <div className="w-6 h-6 rounded-full border border-border flex items-center justify-center group-hover:border-primary/50 transition-colors">
                  <ChevronLeft size={12} className="group-hover:-translate-x-0.5 transition-transform" />
                </div>
                <span className="text-[11px] font-bold">{t('clip_editor.polish.editor')}</span>
              </Button>
            </div>

            </>}

            {isAlreadyPublished ? (
              <div className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
                This clip is already published. Publish and social targets are locked. You can still tweak polish and use{" "}
                <span className="font-semibold text-foreground">Download</span> to export a new MP4.
              </div>
            ) : null}

            {composeEnabled && composeSources.length >= 2 && searchParams.get('manual')!=='1' && (
              <ComposeTimelinePanel
                contentId={id!}
                sources={composeSources}
                transitions={composeTransitions}
                onUpdated={({ sources, transitions, title: nextTitle }) => {
                  setComposeSources(sources);
                  setComposeTransitions(transitions);
                  if (nextTitle) setTitle(nextTitle);
                }}
              />
            )}

            {(!isClipStudioV3||!manualCompose)&&sequenceSoundDesignPanel}

            <div className={isClipStudioV3?"min-w-0 space-y-3":"grid lg:grid-cols-[minmax(0,1fr)_minmax(360px,420px)] gap-4 lg:gap-5 pb-32 md:pb-0 lg:items-start"}>
              {/* Preview Column — stays visible while caption controls scroll */}
              <div className="space-y-3 md:space-y-4 lg:sticky lg:top-3 lg:self-start">

                <div className="w-full flex flex-col items-center space-y-3">
                <div data-clip-player className={cn("w-full space-y-1",isClipStudioV3&&"clip-timeline-player")} style={{"--clip-player-ratio":displayPreviewRatio} as React.CSSProperties}><div
                  ref={polishPreviewRef}
                  data-clip-preview
                  className="relative bg-background rounded-xl overflow-hidden shadow-soft-2xl border border-border group mx-auto"
                  style={{
                    aspectRatio: displayPreviewRatio,
                    height: 'auto',
                    width: `min(100%, calc(${previewOriginal&&displayPreviewRatio>=1?'64dvh':isClipStudioV3?'72dvh':'min(54dvh, 560px)'} * ${displayPreviewRatio}))`,
                    maxWidth: !isClipStudioV3&&displayPreviewRatio<1 ? '360px' : '100%',
                  }}
                >
                {previewGuides}
                {activePreviewSrc ? (
                  <div
                    className="w-full h-full"
                    style={previewReadOnly ? undefined : previewFilterStyle}
                  >
                  <video
                    ref={videoRef}
                    key={sequencePreview.active?`sequence:${id}`:`${previewOriginal?'original':showingFinalRender?'rendered':'edit'}:${activePreviewSrc}`}
                    src={activePreviewSrc || undefined}
                    className="w-full h-full object-cover transform-gpu"
                    style={{objectFit:previewOriginal?'contain':undefined,objectPosition:previewReadOnly?'center':cropMode==='face'?'center 17.5%':'center'}}
                    muted={false}
                    playsInline
                    controls={false}
                    loop={previewReadOnly}
                    onLoadedMetadata={(e) => {
                      if(previewOriginal&&activePreviewSrc&&e.currentTarget.videoWidth>0&&e.currentTarget.videoHeight>0)setOriginalMediaGeometry({src:activePreviewSrc,width:e.currentTarget.videoWidth,height:e.currentTarget.videoHeight});
                    if(sequencePreview.active){sequencePreview.control.metadata(e.currentTarget);applyPreviewMix();return;}
                      if (previewReadOnly) {
                        e.currentTarget.currentTime = 0;
                        setCurrentTime(0);
                        if(showingFinalRender)setRenderPreviewDuration(
                          Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0,
                        );
                        else if(previewOriginal&&Number.isFinite(e.currentTarget.duration))setDuration(e.currentTarget.duration);
                        mixBgmRef.current?.pause();
                        applyPreviewMix();
                        return;
                      }
                      const start = finalTrim?.start ?? trimStart;
                      e.currentTarget.currentTime = start;
                      setCurrentTime(start);
                      applyPreviewMix();
                    }}
                    onTimeUpdate={(e) => {
                      if(sequencePreview.active){sequencePreview.control.tick(e.currentTarget);return;}
                      const tNow = e.currentTarget.currentTime;
                      setCurrentTime(tNow);
                      if (previewReadOnly) return;
                      const start = finalTrim?.start ?? trimStart;
                      const end = finalTrim?.end ?? trimEnd;
                      if (tickCoachStitch(e.currentTarget, tNow)) return;
                      // Fire applied Enhance transitions when the playhead crosses them.
                      if (!transitionPreviewActiveRef.current && appliedTransitions.length) {
                        const rel = tNow - start;
                        for (const tr of appliedTransitions) {
                          const key = `${tr.type}@${tr.time.toFixed(2)}`;
                          if (transitionFiredKeysRef.current.has(key)) continue;
                          if (Math.abs(rel - tr.time) <= 0.18) {
                            transitionFiredKeysRef.current.add(key);
                            showTransitionFlash(tr, 900);
                            break;
                          }
                        }
                      }
                      if (tNow >= end - 0.05) {
                        e.currentTarget.currentTime = start;
                        setCurrentTime(start);
                        transitionFiredKeysRef.current.clear();
                        soundOverlayFiredRef.current.clear();
                        if (mixBgmRef.current) mixBgmRef.current.currentTime = 0;
                        syncSoundOverlays(start, true);
                        return;
                      }
                      syncSoundOverlays(tNow, !e.currentTarget.paused);
                    }}
                    onEnded={()=>{if(sequencePreview.active)sequencePreview.control.ended();}}
                    onError={()=>{if(sequencePreview.active)sequencePreview.control.fail();}}
                    onPlay={(e) => {
                      if(sequencePreview.active){applyPreviewMix();return;}
                      setIsPlaying(true);
                      setPreviewingTrackId(null);
                      transitionFiredKeysRef.current.clear();
                      if (previewReadOnly) {
                        mixBgmRef.current?.pause();
                        stopSoundOverlays();
                        return;
                      }
                      syncSoundOverlays(e.currentTarget.currentTime, true);
                    }}
                    onPause={() => {
                      if(sequencePreview.active)return;
                      setIsPlaying(false);
                      mixBgmRef.current?.pause();
                      syncSoundOverlays(0, false);
                    }}
                  />
                  </div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">
                    {videoLoading || isRendering ? "Loading preview…" : "No clip media yet"}
                  </div>
                )}

                {!previewReadOnly&&id&&clipOverlays.length?<ClipImageOverlayPreview contentId={id} layers={clipOverlays} timeMs={t3PlayheadMs} durationMs={t3DurationMs}/>:null}

                <button
                  type="button"
                  className="absolute inset-0 z-[15] cursor-pointer bg-transparent border-0 p-0"
                  onClick={() => void togglePlayback()}
                  aria-label={isPlaying ? t('clip_editor.player.pause') : t('clip_editor.player.play')}
                />

                <div className={isClipStudioV3?"hidden":"absolute inset-0 z-[16] flex items-center justify-center pointer-events-none"}>
                  <motion.div
                    initial={false}
                    animate={{ scale: isPlaying ? 0.9 : 1, opacity: isPlaying ? 0 : 1 }}
                  >
                    <div className="size-14 md:size-16 bg-popover/80 backdrop-blur-xl rounded-full text-foreground border border-border shadow-soft-xl flex items-center justify-center">
                      <Play size={24} fill="currentColor" className="ml-1" />
                    </div>
                  </motion.div>
                </div>

                {/* Duration overlay */}
                <div className="absolute top-3 left-3 px-2 py-1 rounded-md bg-black/60 text-[10px] font-mono font-bold text-white pointer-events-none">
                  {showingFinalRender
                    ? `${formatTime(Math.max(0, currentTime))} / ${formatTime(renderPreviewDuration || 0)}`
                    : `${formatTime(Math.max(0, currentTime - (finalTrim?.start ?? trimStart)))} / ${formatTime((finalTrim?.end ?? trimEnd) - (finalTrim?.start ?? trimStart))}`}
                </div>

                {!previewReadOnly && (enhanceShowOriginal || isNoiseReduced || colorCorrection > 0) ? (
                  <div className="absolute bottom-3 left-3 right-3 z-20 pointer-events-none flex justify-center">
                    <div className="px-2.5 py-1 rounded-md bg-black/70 text-[10px] font-bold text-white">
                      {enhanceShowOriginal
                        ? t("clip_editor.polish.enhance.comparing", { defaultValue: "Original" })
                        : [
                            colorCorrection > 0
                              ? t("clip_editor.polish.enhance.color_pct", {
                                  defaultValue: "Color {{pct}}%",
                                  pct: colorCorrection,
                                })
                              : null,
                            isNoiseReduced
                              ? t("clip_editor.polish.enhance.noise_on", { defaultValue: "Noise reduced" })
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                    </div>
                  </div>
                ) : null}

                {/* Preview Badge */}
                <div className="absolute top-3 right-3 z-20 pointer-events-none">
                  <div
                    className={cn(
                      "px-2.5 py-1 rounded-md border text-[10px] font-bold shadow-soft-xl flex items-center gap-1.5",
                      showingFinalRender
                        ? "bg-emerald-600/90 border-emerald-400/40 text-white"
                        : "bg-popover/80 backdrop-blur-xl border-border text-foreground",
                    )}
                  >
                    {showingFinalRender ? (
                      <>
                        <CheckCircle2 size={12} />
                        Final render
                      </>
                    ) : (
                      <>
                        <Sparkles size={12} className="text-primary" />
                        {previewOriginal?'Original clip':'Edit preview'}
                      </>
                    )}
                  </div>
                </div>

                {/* Caption overlays only for live preview — final render already has them burned in */}
                <ClipTypographyOverlay
                  aspect={clipOutputDimensions(clipAspect).width/clipOutputDimensions(clipAspect).height}
                raw={canonicalTypographyRaw}
                safeInset={t3Composition.safeInset}
                  timeMs={Math.max(0, (currentTime - trimStart) * 1000 / editorVideo.speed)}
                  locked={editsLocked}
                  finalRender={previewReadOnly}
                  enabled={canonicalTypography.active}
                  interactive={canonicalTypography.active && !editsLocked && !previewReadOnly && !t3LayoutBusy && !isPlaying}
                  layers={t3Composition.layers.map((layer) => ({
                    id: layer.id,
                    positionX: layer.positionX,
                    verticalAnchor: layer.verticalAnchor,
                    startMs: layer.startMs,
                    endMs: layer.endMs,
                    fontSize: layer.fontSize,
                    text: layer.text,
                    lineCount: Math.max(1, layer.text.split('\n').length),
                  }))}
                  activeLayerId={t3Composition.activeLayerId}
                  onSelectLayer={layerId=>{stopAllPreviewPlayback();stopSoundOverlays();onT3SelectLayer(layerId);}}
                  onPositionChange={onT3PositionChange}
                />
                {!previewReadOnly &&
                !canonicalTypography.active &&
                !editsLocked &&
                (topText || hooks[0]?.text) &&
                coachOverlayOnCut(currentTime, coachTextCuts) ? (
                  <DraggableCaptionOverlay
                    text={topText || hooks[0]?.text || ""}
                    xPct={topOverlay.x}
                    yPct={topOverlay.y}
                    onChange={(x, y) => setTopOverlay({ x, y })}
                    fontFamily={clipCaptionFontCss(captionFontId)}
                    stageRef={polishPreviewRef}
                    label={t("clip_editor.polish.meme.top_text")}
                    color={captionTextColor}
                  />
                ) : null}
                {!previewReadOnly &&
                !canonicalTypography.active &&
                !editsLocked &&
                bottomText &&
                coachOverlayOnCut(currentTime, coachTextCuts) ? (
                  <DraggableCaptionOverlay
                    text={bottomText}
                    xPct={bottomOverlay.x}
                    yPct={bottomOverlay.y}
                    onChange={(x, y) => setBottomOverlay({ x, y })}
                    fontFamily={clipCaptionFontCss(captionFontId)}
                    stageRef={polishPreviewRef}
                    label={t("clip_editor.polish.meme.bottom_text")}
                    color={captionTextColor}
                  />
                ) : null}
                  </div>{isClipStudioV3&&previewTransport}</div>
                {!isClipStudioV3&&(<Button
                  type="button"
                  size="lg"
                  className="w-full rounded-full font-bold h-11"
                  onClick={() => void togglePlayback()}
                  disabled={!activePreviewSrc}
                >
                  {isPlaying ? <Pause size={18} fill="currentColor" className="mr-2" /> : <Play size={18} fill="currentColor" className="mr-2 ml-0.5" />}
                  {isPlaying
                    ? t("clip_editor.player.pause", { defaultValue: "Pause" })
                    : showingFinalRender
                      ? "Preview Clip"
                      : selectedTrackId
                        ? "Preview with Music"
                        : "Preview Clip"}
                </Button>)}
              </div>
                {sequenceTimeline}
                {/* AI Sound Design Review — under polish clip preview (hidden when empty) */}
                <div
                  ref={setSoundReviewHost}
                  className="w-full min-w-0 empty:hidden"
                  data-sound-review-host="polish"
                />
            </div>

            {/* Controls Column — independent scroll on lg (CLIP-SCROLL); canvas column stays sticky */}
            {!isClipStudioV3 && polishControls}
          </div>
        </motion.div>
      )}

</div>{isClipStudioV3&&id&&!videoLoading&&<aside aria-label="Clip inspector" className="clip-editor-inspector min-w-0 space-y-3 rounded-xl border border-border bg-card p-3 xl:sticky xl:top-3 xl:max-h-[calc(100dvh-2rem)] xl:overflow-y-auto">{projectControls}{step==='trim'&&<details aria-label="Text and typography" className="rounded-xl border border-border bg-card p-4"><summary className="cursor-pointer text-sm font-semibold">Text &amp; typography</summary><div className="mt-4">{t3Authorized?<fieldset disabled={editsLocked}><CanonicalTypographyControls draft={t3Composition} aspect={clipAspect} durationMs={t3DurationMs} playheadMs={t3PlayheadMs} busy={t3LayoutBusy} error={t3LayoutError} onChange={onT3CompositionChange} onPatchActive={onT3PatchActive}/></fieldset>:canonicalTypographyRaw?<p className="text-sm text-muted-foreground">This saved advanced layout is preserved. Advanced text editing must be available before changing it.</p>:<BasicClipTextControls top={topText} bottom={bottomText} font={captionFontId} color={captionTextColor} disabled={editsLocked} onTop={setTopText} onBottom={setBottomText} onFont={setCaptionFontId} onColor={setCaptionTextColor}/>}</div></details>}{step==='polish'?polishControls:<><ClipVideoInspector value={editorVideo} disabled={editsLocked} onChange={setEditorVideo}/><ClipImageOverlayInspector layers={clipOverlays} durationMs={t3DurationMs} playheadMs={t3PlayheadMs} disabled={editsLocked} onChange={setClipOverlays}/></>}</aside>}</div>
</div>
        </div>

        {/* Polishing Overlay */}
        <AnimatePresence>
          {isReviewingTrim && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-background/40 backdrop-blur-md z-[100] flex items-center justify-center p-6"
            >
              <div className="ui-card w-full max-w-lg p-8 shadow-2xl text-center space-y-6">
                <div className="ui-icon-chip-primary w-20 h-20 bg-primary text-primary-foreground mx-auto shadow-lg shadow-primary/20">
                  <Play size={32} fill="currentColor" className="ml-1" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-2xl font-display font-bold text-foreground">{t('clip_editor.overlays.review_title')}</h3>
                  <p className="text-muted-foreground text-sm">
                    {t('clip_editor.overlays.review_desc', { duration: formatSpan(trimStart, trimEnd) })}
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${reviewProgress}%` }}
                      className="h-full bg-primary"
                    />
                  </div>
                  <div className="flex justify-between items-center">
                    <button
                      onClick={() => {
                        reviewAdvanceLockRef.current = true;
                        isReviewingTrimRef.current = false;
                        setIsReviewingTrim(false);
                        if (reviewIntervalRef.current) {
                          clearInterval(reviewIntervalRef.current);
                          reviewIntervalRef.current = null;
                        }
                        videoRef.current?.pause();
                        mixBgmRef.current?.pause();
                        setIsPlaying(false);
                      }}
                      className="text-xs font-bold text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {t('clip_editor.overlays.cancel')}
                    </button>
                    <Button
                      onClick={() => {
                        reviewAdvanceLockRef.current = true;
                        void startPolishing();
                      }}
                      size="xl"
                      className="px-6 h-10 text-xs font-bold shadow-lg shadow-primary/20 flex items-center gap-2"
                    >
                      {t('clip_editor.overlays.skip_polish')}
                      <ChevronRight size={14} />
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {isPolishing && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-background/80 backdrop-blur-xl z-[100] flex items-center justify-center p-6"
            >
              <div className="w-full max-w-md space-y-8">
                <div className="text-center space-y-4">
                  <div className="relative w-24 h-24 mx-auto">
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
                      className="absolute inset-0 rounded-full border-2 border-dashed border-primary/30"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Sparkles size={40} className="text-primary animate-pulse" />
                    </div>
                  </div>
                  <h3 className="text-3xl font-display font-bold text-foreground">{t('clip_editor.overlays.polishing_title')}</h3>
                  <p className="text-muted-foreground">{t('clip_editor.overlays.polishing_desc')}</p>
                </div>

                <div className="space-y-6">
                  {polishSteps.map((s, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{
                        opacity: polishStep >= i ? 1 : 0.3,
                        x: 0,
                        scale: polishStep === i ? 1.02 : 1
                      }}
                      className={cn(
                        "flex items-center gap-4 p-4 rounded-md border transition-all",
                        polishStep === i ? "bg-primary/5 border-primary/20 shadow-lg shadow-primary/5" : "bg-muted/30 border-transparent"
                      )}
                    >
                      <div className={cn(
                        "w-10 h-10 rounded-md flex items-center justify-center transition-colors",
                        polishStep > i ? "bg-brand-secondary text-primary-foreground" :
                        polishStep === i ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                      )}>
                        {polishStep > i ? <CheckCircle2 size={20} /> : <Clock size={20} />}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-bold text-foreground">{t(s.label)}</p>
                        <p className="text-[10px] text-muted-foreground font-medium">
                          {polishStepNotes[i] || t(s.subtext)}
                        </p>
                      </div>
                      {polishStep === i && (
                        <Loader2 size={18} className="text-primary animate-spin" />
                      )}
                    </motion.div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] font-bold text-muted-foreground tracking-[0.2em]">
                    <span>{t('clip_editor.overlays.overall_progress')}</span>
                    <span>{polishProgress}%</span>
                  </div>
                  <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${polishProgress}%` }}
                      className="h-full bg-primary shadow-[0_0_20px_rgba(var(--primary),0.5)]"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
        <ClipPublishPreview
          open={publishPreviewOpen}
          onOpenChange={setPublishPreviewOpen}
          onConfirm={() => void handlePublishContent()}
          confirming={isPublishing}
          videoSrc={videoSrc}
          title={title}
          caption={socialCaption || title}
          hashtags={hashtags}
          hook={hooks[0]?.text}
          topText={topText}
          bottomText={bottomText}
          platforms={socialPlatforms}
        />
      </div>
  );
}
