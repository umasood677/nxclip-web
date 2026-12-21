import {rebaseAudioAutomation} from './audioAutomation';
import {EditorTooltip} from './EditorTooltip';
import {resizeMusicNote} from './libraryMusicTimeline';
import {audioNoteDragStart} from './audioNoteDrag';
import { useEffect, useMemo, useRef, useState } from "react";
import { GripVertical, Pause, Play, Square, Trash2, Volume2, VolumeX } from "lucide-react";
import { cn } from "../../lib/utils";

export type TimelineEdlItem = {
  id: string;
  type: "original" | "voice" | "foley" | "ambience" | "music";
  startMs: number;
  endMs?: number;
  sourceInMs?:number;
  gainEnvelope?:Array<{startMs:number;endMs:number;gain:number}>;
  gainDb: number;
  enabled: boolean;
  fadeInMs?:number;
  fadeOutMs?:number;
  /** Kept so Review edits do not strip TTS/Foley refs before Final Render. */
  assetId?: string;
  sourceUrl?: string;
  metadata?: { text?: string; type?: string; [key:string]:unknown };
};

type Props = {
  durationMs: number;
  items: TimelineEdlItem[];
  disabled?: boolean;
  onChange: (items: TimelineEdlItem[]) => void;
  /** Wider dock under trim timeline. */
  comfortable?: boolean;
  /** Clip currently playing via the note preview control. */
  previewingId?: string | null;
  /** Play / stop commentary or Foley for a single timeline note. */
  onPreviewClip?: (item: TimelineEdlItem) => void;
  onAuditionVolume?: (item: TimelineEdlItem) => void;
  /**
   * Persist edited commentary text and regenerate TTS for that line.
   * Called when the creator saves the textarea (blur / Apply).
   */
  onCommitVoiceText?: (item: TimelineEdlItem, text: string) => void;
};

const LAYER_ORDER: TimelineEdlItem["type"][] = [
  "voice",
  "foley",
  "ambience",
  "music",
  "original",
];

const GAIN_LAYERS = new Set<TimelineEdlItem["type"]>(["ambience", "original"]);

const GAIN_MIN_DB = -24;
const GAIN_MAX_DB = 6;

const LAYER_META: Record<
  TimelineEdlItem["type"],
  { short: string; name: string; accent: string; clip: string; muted: string; fill: string }
> = {
  voice: {
    short: "VO",
    name: "Commentary",
    accent: "bg-sky-400",
    clip: "bg-sky-500/20 text-sky-100 border-sky-400/35",
    muted: "bg-sky-950/80 text-sky-200/40 border-sky-800/40",
    fill: "bg-sky-400",
  },
  foley: {
    short: "SFX",
    name: "Foley",
    accent: "bg-amber-400",
    clip: "bg-amber-500/20 text-amber-100 border-amber-400/35",
    muted: "bg-amber-950/80 text-amber-200/40 border-amber-800/40",
    fill: "bg-amber-400",
  },
  ambience: {
    short: "AMB",
    name: "Ambience",
    accent: "bg-teal-400",
    clip: "bg-teal-500/20 text-teal-100 border-teal-400/35",
    muted: "bg-teal-950/80 text-teal-200/40 border-teal-800/40",
    fill: "bg-teal-400",
  },
  music: {
    short: "BGM",
    name: "Music",
    accent: "bg-violet-400",
    clip: "bg-violet-500/20 text-violet-100 border-violet-400/35",
    muted: "bg-violet-950/80 text-violet-200/40 border-violet-800/40",
    fill: "bg-violet-400",
  },
  original: {
    short: "SRC",
    name: "Original",
    accent: "bg-zinc-300",
    clip: "bg-zinc-500/20 text-zinc-100 border-zinc-400/35",
    muted: "bg-zinc-900/80 text-zinc-400/50 border-zinc-700/40",
    fill: "bg-zinc-300",
  },
};

function formatClock(ms: number): string {
  const s = Math.max(0, ms) / 1000;
  const m = Math.floor(s / 60);
  const rem = s - m * 60;
  return `${m}:${rem.toFixed(1).padStart(4, "0")}`;
}

function formatGain(db: number): string {
  const rounded = Math.round(db * 10) / 10;
  if (rounded > 0) return `+${rounded.toFixed(1)}`;
  return `${rounded.toFixed(1)}`;
}

function gainToPct(gainDb: number): number {
  const clamped = Math.min(GAIN_MAX_DB, Math.max(GAIN_MIN_DB, gainDb));
  return ((clamped - GAIN_MIN_DB) / (GAIN_MAX_DB - GAIN_MIN_DB)) * 100;
}

function pctToGain(pct: number): number {
  const t = Math.min(1, Math.max(0, pct / 100));
  const raw = GAIN_MIN_DB + t * (GAIN_MAX_DB - GAIN_MIN_DB);
  return Math.round(raw * 2) / 2;
}

/** Full text / name — tooltips + selected detail row. */
function clipDetailLabel(item: TimelineEdlItem): string {
  if (item.type === "voice" && item.metadata?.text?.trim()) {
    return item.metadata.text.trim();
  }
  if (item.type === "foley") {
    const kind = item.metadata?.type || item.assetId || "foley";
    return String(kind).replace(/[-_]/g, " ");
  }
  if (item.type === "ambience") {
    return String(item.metadata?.type || item.assetId || "ambience").replace(/[-_]/g, " ");
  }
  if (item.type === "music") return item.metadata?.text || item.assetId || "Music";
  return "original";
}

/** Compact chip on the note itself (notes are too narrow for full commentary). */
function clipShortLabel(item: TimelineEdlItem, indexInLayer: number): string {
  if (item.type === "voice") {
    const text = item.metadata?.text?.trim() || "";
    if (!text) return `VO ${indexInLayer + 1}`;
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length <= 3) return words.join(" ");
    return `${words.slice(0, 3).join(" ")}…`;
  }
  if (item.type === "foley") {
    const kind = String(item.metadata?.type || item.assetId || "sfx")
      .replace(/[-_]/g, " ")
      .trim();
    const words = kind.split(/\s+/).filter(Boolean);
    if (words.length <= 2) return words.join(" ") || `SFX ${indexInLayer + 1}`;
    return `${words.slice(0, 2).join(" ")}…`;
  }
  return clipDetailLabel(item);
}

function hasPlayableHint(item: TimelineEdlItem): boolean {
  if (item.type === "voice") {
    return Boolean(item.sourceUrl && /^https?:\/\//i.test(item.sourceUrl));
  }
  if (item.type === "foley") {
    return Boolean(item.assetId || item.metadata?.type || item.sourceUrl);
  }
  return true;
}

function defaultSpanMs(type: TimelineEdlItem["type"]): number {
  if (type === "foley") return 450;
  if (type === "voice") return 2200;
  if (type === "ambience" || type === "music" || type === "original") return 4000;
  return 1200;
}

/** Keep clip length when retiming so commentary is not crushed near the keep-window end. */
function itemSpanMs(item: TimelineEdlItem): number {
  const fallback = defaultSpanMs(item.type);
  if (typeof item.endMs === "number" && Number.isFinite(item.endMs)) {
    return Math.max(180, item.endMs - item.startMs);
  }
  return fallback;
}

function fitStartForSpan(startMs: number, spanMs: number, widthMs: number): {
  startMs: number;
  endMs: number;
  clipped: boolean;
} {
  const span = Math.max(180, spanMs);
  let start = Math.max(0, Math.round(startMs));
  let end = start + span;
  let clipped = false;
  if (end > widthMs) {
    start = Math.max(0, widthMs - span);
    end = start + span;
    if (end > widthMs) {
      end = widthMs;
      clipped = true;
    }
  }
  return { startMs: start, endMs: end, clipped };
}

type GainBarProps = {
  item: TimelineEdlItem;
  disabled?: boolean;
  fill: string;
  onGainLive: (id: string, gainDb: number) => void;
  onGainCommit: (id: string, gainDb: number) => void;
  onAudition?: (item: TimelineEdlItem) => void;
  onToggleMute: (id: string) => void;
};

function GainLevelBar({
  item,
  disabled,
  fill,
  onGainLive,
  onGainCommit,
  onAudition,
  onToggleMute,
}: GainBarProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const pct = gainToPct(item.gainDb);

  const readGainFromEvent = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return item.gainDb;
    const rect = el.getBoundingClientRect();
    const x = Math.min(Math.max(0, clientX - rect.left), rect.width);
    return pctToGain((x / Math.max(1, rect.width)) * 100);
  };

  return (
    <div
      className={cn(
        "audio-gain-bar absolute inset-y-1 left-2 right-2 flex items-center gap-2 rounded border px-2",
        item.enabled
          ? "border-white/12 bg-black/40"
          : "border-white/8 bg-black/25 opacity-55",
      )}
    >
      <span className="w-12 shrink-0 font-mono text-[10px] font-semibold tabular-nums text-white/70">
        {formatGain(item.gainDb)}
        <span className="ml-0.5 text-white/35">dB</span>
      </span>

      <div className="relative min-w-0 flex-1">
        <div
          ref={trackRef}
          role="slider"
          aria-valuemin={GAIN_MIN_DB}
          aria-valuemax={GAIN_MAX_DB}
          aria-valuenow={item.gainDb}
          aria-label={`${item.type} volume`}
          tabIndex={disabled ? -1 : 0}
          className={cn(
            "relative h-1.5 touch-none rounded-full bg-white/10",
            disabled ? "cursor-not-allowed opacity-50" : "cursor-ew-resize",
          )}
          onPointerDown={(e) => {
            if (disabled) return;
            e.preventDefault();
            e.stopPropagation();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            setDragging(true);
            onGainLive(item.id, readGainFromEvent(e.clientX));
          }}
          onPointerMove={(e) => {
            if (!dragging || disabled) return;
            onGainLive(item.id, readGainFromEvent(e.clientX));
          }}
          onPointerUp={(e) => {
            if (!dragging) return;
            setDragging(false);
            const gainDb=readGainFromEvent(e.clientX);
            onGainCommit(item.id,gainDb);onAudition?.({...item,gainDb});
          }}
          onPointerCancel={() => setDragging(false)}
          onKeyUp={event=>{if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(event.key)&&!disabled)onAudition?.(item);}}
          onKeyDown={(e) => {
            if (disabled) return;
            const step = e.shiftKey ? 2 : 0.5;
            if (e.key === "ArrowRight" || e.key === "ArrowUp") {
              e.preventDefault();
              onGainCommit(item.id, Math.min(GAIN_MAX_DB, item.gainDb + step));
            } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
              e.preventDefault();
              onGainCommit(item.id, Math.max(GAIN_MIN_DB, item.gainDb - step));
            }
          }}
        >
          <div
            className={cn(
              "absolute inset-y-0 left-0 rounded-full opacity-95",
              item.enabled ? fill : "bg-white/20",
            )}
            style={{ width: `${pct}%` }}
          />
          <div
            className={cn(
              "absolute top-1/2 z-10 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-white shadow-md",
              dragging && "scale-110",
            )}
            style={{ left: `${pct}%` }}
            aria-hidden
          />
        </div>

      </div>

      <EditorTooltip content={item.enabled ? "Mute this audio" : "Unmute this audio"}><button
        type="button"
        disabled={disabled}

        aria-label={`${item.enabled ? "Mute" : "Unmute"} ${item.type} audio`}
        aria-pressed={!item.enabled}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/50 hover:bg-white/10 hover:text-white disabled:opacity-40"
        onClick={(e) => {
          e.stopPropagation();
          onToggleMute(item.id);
        }}
      >
        {item.enabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
      </button></EditorTooltip>
    </div>
  );
}

/** Multi-track sound timeline — editor-style lanes under trim. */
export function AudioTimelineEditor({
  durationMs,
  items,
  disabled,
  onChange,
  comfortable,
  previewingId,
  onPreviewClip,
  onAuditionVolume,
  onCommitVoiceText,
}: Props) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [draft, setDraft] = useState<TimelineEdlItem[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [voiceDraft, setVoiceDraft] = useState("");
  const dragSpanRef = useRef(0);
  const noteDragRef=useRef({pointerX:0,startMs:0,moved:false});
  /** Track lane element for drag math — must not use the clip button's box after setPointerCapture. */
  const dragTrackRef = useRef<HTMLElement | null>(null);
  /** Sync id for pointermove before React re-renders dragId state. */
  const dragIdRef = useRef<string | null>(null);
  const draftRef = useRef<TimelineEdlItem[] | null>(null);
  const musicResizeRef=useRef<{item:TimelineEdlItem;edge:'start'|'end';pointerX:number;width:number}|null>(null);
  const widthMs = Math.max(1000, durationMs);
  const view = draft || items;
  const railW = comfortable ? "w-32" : "w-28";
  const rowH = "h-[52px]";

  const byLayer = useMemo(() => {
    const map = new Map<TimelineEdlItem["type"], TimelineEdlItem[]>();
    for (const t of LAYER_ORDER) map.set(t, []);
    for (const item of view) {
      const list = map.get(item.type) || [];
      list.push(item);
      map.set(item.type, list);
    }
    return map;
  }, [view]);

  const ticks = useMemo(() => {
    const count = comfortable ? 5 : 4;
    return Array.from({ length: count + 1 }, (_, i) => (widthMs * i) / count);
  }, [widthMs, comfortable]);

  const selected = useMemo(
    () => (selectedId ? view.find((it) => it.id === selectedId) : undefined),
    [selectedId, view],
  );

  useEffect(() => {
    if (selected?.type === "voice") {
      setVoiceDraft(selected.metadata?.text?.trim() || "");
    } else {
      setVoiceDraft("");
    }
  }, [selected?.id, selected?.type, selected?.metadata?.text]);

  const patchLocal = (id: string, patch: Partial<TimelineEdlItem>) => {
    const base = draftRef.current || items;
    const next = base.map((it) => (it.id === id ? { ...it, ...patch } : it));
    draftRef.current = next;
    setDraft(next);
    return next;
  };

  const commit = (next: TimelineEdlItem[]) => {
    draftRef.current = null;
    setDraft(null);
    onChange(rebaseAudioAutomation(items,next));
  };

  const commitGain = (id: string, gainDb: number) => {
    const next = view.map((it) => (it.id === id ? { ...it, gainDb } : it));
    setDraft(null);
    onChange(next);
  };

  const finishNoteVolume=()=>{const next=draftRef.current;if(!next||!selected)return;const item=next.find(row=>row.id===selected.id);commit(next);if(item)onAuditionVolume?.(item);};

  const moveClipToClientX = (clientX: number, trackEl: HTMLElement, id: string) => {
    if (disabled || dragIdRef.current !== id) return;
    const rect = trackEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const span = dragSpanRef.current || 180;
    const rawStart=audioNoteDragStart(noteDragRef.current.startMs,noteDragRef.current.pointerX,clientX,rect.width,widthMs,span);
    if(rawStart===null)return;
    noteDragRef.current.moved=true;setDragId(id);
    const fitted = fitStartForSpan(rawStart, span, widthMs);
    patchLocal(id, { startMs: fitted.startMs, endMs: fitted.endMs });
  };

  const endClipDrag = () => {
    const id = dragIdRef.current;
    const next = draftRef.current;
    dragIdRef.current = null;
    dragTrackRef.current = null;
    setDragId(null);
    if (id && next&&noteDragRef.current.moved) commit(next);
    else {draftRef.current=null;setDraft(null);}
  };

  const commitSelectedStartSec = (rawSec: string) => {
    if (!selected || disabled) return;
    const sec = Number(rawSec);
    if (!Number.isFinite(sec)) return;
    const span = itemSpanMs(selected);
    const fitted = fitStartForSpan(Math.round(sec * 1000), span, widthMs);
    commit(
      view.map((it) =>
        it.id === selected.id
          ? { ...it, startMs: fitted.startMs, endMs: fitted.endMs }
          : it,
      ),
    );
  };

  const activeLayers = LAYER_ORDER.filter((layer) => {
    const row = byLayer.get(layer) || [];
    return row.length > 0 || layer === "original";
  });

  const layerCounts = useMemo(() => {
    const c = { voice: 0, foley: 0, ambience: 0, music: 0, original: 0 };
    for (const it of view) c[it.type] += 1;
    return c;
  }, [view]);

  return (
    <div className="clip-audio-timeline overflow-hidden rounded-xl border border-white/10 bg-[#0a0c10] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
      {/* Layer chips + duration */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 bg-black/50 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["voice", "foley", "ambience", "original"] as const).map((t) => {
            const n = layerCounts[t];
            if (t !== "original" && n === 0) return null;
            const meta = LAYER_META[t];
            return (
              <span
                key={t}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-white/70"
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", meta.accent)} />
                {meta.name}
                <span className="font-mono text-white/40">{n || (t === "original" ? 1 : 0)}</span>
              </span>
            );
          })}
        </div>
        <span className="font-mono text-[10px] tabular-nums text-white/40">
          {formatClock(0)} – {formatClock(widthMs)}
        </span>
      </div>

      {/* Time ruler */}
      <div className="flex border-b border-white/8 bg-black/30">
        <div
          className={cn(
            "shrink-0 border-r border-white/8 px-2 py-1.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-white/30",
            railW,
          )}
        >
          Time
        </div>
        <div className="relative min-h-[26px] flex-1 overflow-hidden px-1">
          {ticks.map((ms, i) => {
            const isFirst = i === 0;
            const isLast = i === ticks.length - 1;
            const pct = (i / (ticks.length - 1)) * 100;
            return (
              <span
                key={ms}
                className={cn(
                  "absolute top-1 font-mono text-[10px] tabular-nums text-white/45",
                  isFirst && "left-1",
                  isLast && "right-1",
                  !isFirst && !isLast && "-translate-x-1/2",
                )}
                style={
                  !isFirst && !isLast
                    ? { left: `${pct}%` }
                    : isLast
                      ? { right: 4 }
                      : { left: 4 }
                }
              >
                {formatClock(ms)}
              </span>
            );
          })}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-between px-1"
            aria-hidden
          >
            {ticks.map((ms) => (
              <span key={`t-${ms}`} className="h-2 w-px bg-white/25" />
            ))}
          </div>
        </div>
      </div>

      <div className="divide-y divide-white/[0.06]">
        {activeLayers.map((layer) => {
          const row = byLayer.get(layer) || [];
          const meta = LAYER_META[layer];
          const layerMuted = row.length > 0 && row.every((it) => !it.enabled);
          const isGainLayer = GAIN_LAYERS.has(layer);

          return (
            <div key={layer} className="flex items-stretch">
              <div
                className={cn(
                  "audio-track-heading relative flex shrink-0 items-center justify-between gap-1 border-r border-white/8 px-2 py-1",
                  railW,
                  "bg-black/25",
                )}
              >
                <span
                  className={cn("absolute inset-y-2 left-0 w-0.5 rounded-full", meta.accent)}
                  aria-hidden
                />
                <div className="min-w-0 flex-1 pl-1">
                  <p className="audio-track-name truncate text-[11px] font-medium leading-tight text-white/85">
                    {meta.name}
                  </p>
                  <p className="audio-track-detail mt-0.5 truncate text-[10px] text-white/45" title={selected?.type===layer?clipDetailLabel(selected):undefined}>
                    {selected?.type===layer&&layer==='foley'?clipDetailLabel(selected):`${row.length} ${row.length===1?'note':'notes'}`}
                  </p>
                </div>
                {row.length > 0 ? (
                  <EditorTooltip content={`${layerMuted ? "Unmute" : "Mute"} ${meta.name}`}><button
                    type="button"
                    disabled={disabled}
                    aria-label={`${layerMuted ? "Unmute" : "Mute"} ${meta.name}`}
                    aria-pressed={layerMuted}

                    className="audio-track-mute flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white/55 hover:bg-white/10 hover:text-white disabled:opacity-40"
                    onClick={() => {
                      const enable = layerMuted;
                      commit(
                        view.map((it) =>
                          it.type === layer ? { ...it, enabled: enable } : it,
                        ),
                      );
                    }}
                  >
                    {layerMuted ? (
                      <VolumeX className="h-3 w-3" />
                    ) : (
                      <Volume2 className="h-3 w-3" />
                    )}
                  </button></EditorTooltip>
                ) : null}
              </div>

              <div
                data-timeline-track={isGainLayer ? undefined : "lane"}
                className={cn(
                  "relative min-w-0 flex-1",
                  isGainLayer
                    ? row.length > 1
                      ? "min-h-[5.5rem]"
                      : comfortable
                        ? "h-[52px]"
                        : "h-[52px]"
                    : rowH,
                  "bg-[#0c0f14]",
                )}
              >
                {!isGainLayer && (
                  <div
                    className="pointer-events-none absolute inset-0 opacity-50"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(90deg, transparent, transparent calc(20% - 1px), rgba(255,255,255,0.04) 20%)",
                    }}
                  />
                )}

                {isGainLayer ? (
                  <div
                    className={cn(
                      "absolute inset-0 flex flex-col justify-center gap-1",
                      row.length > 1 && "py-1",
                    )}
                  >
                    {(row.length
                      ? row
                      : [
                          {
                            id: `ed-${layer}-placeholder`,
                            type: layer,
                            startMs: 0,
                            endMs: widthMs,
                            gainDb: 0,
                            enabled: true,
                          } as TimelineEdlItem,
                        ]
                    ).map((item) => (
                      <div key={item.id} className="relative h-10 w-full shrink-0">
                        <GainLevelBar
                          item={item}
                          disabled={disabled || item.id.includes("placeholder")}
                          fill={meta.fill}
                          onGainLive={(id, gainDb) => {
                            setDraft(
                              view.map((it) => (it.id === id ? { ...it, gainDb } : it)),
                            );
                          }}
                          onGainCommit={commitGain}
                          onAudition={onAuditionVolume}
                          onToggleMute={(id) =>
                            commit(
                              view.map((it) =>
                                it.id === id ? { ...it, enabled: !it.enabled } : it,
                              ),
                            )
                          }
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  row.map((item, rowIndex) => {
                    const left = (item.startMs / widthMs) * 100;
                    const spanMs = Math.max(
                      180,
                      (item.endMs ?? item.startMs + defaultSpanMs(layer)) - item.startMs,
                    );
                    const widthPct = Math.min(100 - left, (spanMs / widthMs) * 100);
                    const detail = clipDetailLabel(item);
                    const short = clipShortLabel(item, rowIndex);
                    const isFoley = item.type === "foley";
                    const isVoice = item.type === "voice";
                    const canPreview =
                      Boolean(onPreviewClip) && (isVoice || isFoley || item.type==='music');
                    const isPreviewing = previewingId === item.id;
                    const audioReady = hasPlayableHint(item);
                    const isSelected = selectedId === item.id;
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          "audio-timeline-note absolute top-2 bottom-2 flex min-w-0 overflow-hidden rounded border text-left transition-[box-shadow,opacity]",
                          item.enabled ? meta.clip : meta.muted,
                          isSelected && "z-10 ring-2 ring-white/80",
                          dragId === item.id && "z-20 scale-[1.02] shadow-lg",
                          !item.enabled && "opacity-50",
                        )}
                        style={{
                          left: `${left}%`,
                          width: `${Math.max(.1, widthPct)}%`,
                          minWidth: 16,
                          maxWidth: `${100-left}%`,
                        }}
                      >
                        {canPreview ? (
                          <EditorTooltip content={
                              isPreviewing
                                ? "Stop preview"
                                : isVoice
                                  ? audioReady
                                    ? "Preview this commentary"
                                    : "Generate & preview commentary voice"
                                  : item.type==='music'?'Preview this music':"Preview this Foley"
                            }><button
                            type="button"
                            aria-label={
                              isPreviewing
                                ? "Stop preview"
                                : isVoice
                                  ? "Preview commentary"
                                  : "Preview Foley"
                            }

                            className={cn(
                              "audio-note-preview relative flex h-full w-5 shrink-0 items-center justify-center border-r border-white/10",
                              isPreviewing
                                ? "bg-black/45 text-white"
                                : "bg-white/5 text-white/80 hover:bg-white/15",
                            )}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onPreviewClip?.(item);
                            }}
                          >
                            {isPreviewing ? (
                              <Pause className="h-3.5 w-3.5" />
                            ) : (
                              <Play className="h-2.5 w-2.5 fill-current" />
                            )}
                            <span
                              className={cn(
                                "absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full",
                                audioReady ? "bg-emerald-300" : "bg-amber-300",
                              )}
                              title={audioReady ? "Audio ready" : "Audio pending"}
                            />
                          </button></EditorTooltip>
                        ) : null}
                        <EditorTooltip content={`${detail}\n${formatClock(item.startMs)}${
                            item.endMs != null ? `–${formatClock(item.endMs)}` : ""
                          }\nDrag to move · double-click mute`}><button
                          type="button"
                          disabled={disabled}

                          onPointerDown={(e) => {
                            if (disabled) return;
                            // Capture on the clip (same element that receives move/up). Parent-track
                            // listeners never see captured events — that previously broke drag.
                            const track = (e.currentTarget as HTMLElement).closest(
                              "[data-timeline-track]",
                            ) as HTMLElement | null;
                            if (!track) return;
                            e.preventDefault();
                            e.currentTarget.setPointerCapture(e.pointerId);
                            dragTrackRef.current = track;
                            dragSpanRef.current = itemSpanMs(item);
                            dragIdRef.current = item.id;
                            draftRef.current = view;
                            noteDragRef.current={pointerX:e.clientX,startMs:item.startMs,moved:false};
                            setSelectedId(item.id);
                            setDraft(view);
                          }}
                          onPointerMove={(e) => {
                            if (disabled || dragIdRef.current !== item.id) return;
                            const trackEl = dragTrackRef.current;
                            if (!trackEl) return;
                            moveClipToClientX(e.clientX, trackEl, item.id);
                          }}
                          onPointerUp={() => {
                            if (dragIdRef.current !== item.id) return;
                            endClipDrag();
                          }}
                          onPointerCancel={() => {
                            if (dragIdRef.current !== item.id) return;
                            dragIdRef.current = null;
                            dragTrackRef.current = null;
                            draftRef.current = null;
                            setDragId(null);
                            setDraft(null);
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            if (disabled) return;
                            commit(
                              view.map((it) =>
                                it.id === item.id
                                  ? { ...it, enabled: !it.enabled }
                                  : it,
                              ),
                            );
                          }}
                          className={cn(
                            "flex min-w-0 flex-1 items-center gap-1 text-left touch-none",
                            "cursor-grab active:cursor-grabbing disabled:cursor-not-allowed",
                            isFoley ? "px-1" : "px-1.5",
                          )}
                        >
                          {!isFoley ? (
                            <GripVertical className="h-3 w-3 shrink-0 opacity-40" />
                          ) : null}
                          <span
                            className={cn(
                              "min-w-0 truncate font-semibold leading-tight",
                              comfortable ? "text-[11px]" : "text-[10px]",
                              isFoley && "text-[9px]",
                            )}
                          >
                            {short}
                          </span>
                        </button></EditorTooltip>
                        {item.type==='music'&&(['start','end'] as const).map(edge=><button key={edge} type="button" aria-label={`Adjust music ${edge}`} title={`Drag to adjust music ${edge}`} disabled={disabled} className={cn('absolute inset-y-0 z-30 w-2 cursor-ew-resize touch-none border-white/40 bg-white/10 hover:bg-white/25 focus:bg-white/30',edge==='start'?'left-0 border-l-2':'right-0 border-r-2')}
                          onPointerDown={event=>{event.preventDefault();event.stopPropagation();const lane=event.currentTarget.closest('[data-timeline-track]');const width=lane?.getBoundingClientRect().width??0;if(width<=0)return;event.currentTarget.setPointerCapture(event.pointerId);musicResizeRef.current={item,edge,pointerX:event.clientX,width};draftRef.current=view;setSelectedId(item.id);}}
                          onPointerMove={event=>{event.stopPropagation();const resize=musicResizeRef.current;if(!resize)return;const next=resizeMusicNote(resize.item,resize.edge,(event.clientX-resize.pointerX)/resize.width*widthMs,widthMs);patchLocal(item.id,next);}}
                          onPointerUp={event=>{event.stopPropagation();if(!musicResizeRef.current)return;musicResizeRef.current=null;if(draftRef.current)commit(draftRef.current);}}
                          onPointerCancel={()=>{musicResizeRef.current=null;draftRef.current=null;setDraft(null);}}
                          onKeyDown={event=>{if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;event.preventDefault();event.stopPropagation();const next=resizeMusicNote(item,edge,(event.key==='ArrowLeft'?-1:1)*(event.shiftKey?500:100),widthMs);setSelectedId(item.id);commit(view.map(row=>row.id===item.id?next:row));}}/>)}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {selected && !GAIN_LAYERS.has(selected.type) ? (
        <div className="space-y-1.5 border-t border-white/8 bg-black/40 px-3 py-2 text-[10px] text-white/55">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wide text-white/70">
              {LAYER_META[selected.type].short}
            </span>
            <label className="inline-flex items-center gap-1 text-white/55">
              Start
              <input
                type="number"
                min={0}
                step={0.1}
                disabled={disabled}
                aria-label={`${selected.type==='voice'?'Commentary':selected.type==='music'?'Music':'Foley'} start seconds`}
                data-timeline-start="1"
                className="h-6 w-16 rounded border border-white/15 bg-black/40 px-1 font-mono text-[10px] text-white"
                value={(selected.startMs / 1000).toFixed(1)}
                onChange={(e) => {
                  // Live edit while typing; commit on blur/Enter.
                  const sec = Number(e.target.value);
                  if (!Number.isFinite(sec) || !selected) return;
                  const span = itemSpanMs(selected);
                  const fitted = fitStartForSpan(Math.round(sec * 1000), span, widthMs);
                  patchLocal(selected.id, {
                    startMs: fitted.startMs,
                    endMs: fitted.endMs,
                  });
                }}
                onBlur={(e) => commitSelectedStartSec(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.currentTarget.blur();
                  }
                }}
              />
              <span className="text-white/35">s</span>
            </label>
            <span className="font-mono tabular-nums text-white/40">
              {formatClock(selected.startMs)}
              {selected.endMs != null ? ` → ${formatClock(selected.endMs)}` : ""}
            </span>
            {selected.type==='music'&&<label className="inline-flex items-center gap-1 text-white/55">End<input type="number" aria-label="Music end seconds" min={(selected.startMs+34)/1000} max={widthMs/1000} step={.1} value={((selected.endMs??widthMs)/1000).toFixed(1)} disabled={disabled} className="h-6 w-16 rounded border border-white/15 bg-black/40 px-1 font-mono text-[10px] text-white" onChange={event=>{const value=Number(event.target.value);if(Number.isFinite(value))patchLocal(selected.id,resizeMusicNote(selected,'end',value*1000-(selected.endMs??widthMs),widthMs));}} onBlur={()=>{if(draftRef.current)commit(draftRef.current);}}/>s</label>}
            {(selected.type==='foley'||selected.type==='music')&&(['fadeInMs','fadeOutMs'] as const).map(key=><label key={key} className="inline-flex items-center gap-2 text-xs text-muted-foreground">{key==='fadeInMs'?'Fade in':'Fade out'}<input aria-label={`${selected.type==='music'?'Music':'Sound effect'} ${key==='fadeInMs'?'fade in':'fade out'} milliseconds`} type="number" disabled={disabled} min={0} max={itemSpanMs(selected)} step={10} value={selected[key]??0} className="h-7 w-20 rounded-md border border-input bg-background px-2 text-xs text-foreground" onChange={event=>patchLocal(selected.id,{[key]:Math.max(0,Math.min(itemSpanMs(selected),Number(event.target.value)||0))})} onBlur={()=>commit(draftRef.current||view)}/><span>ms</span></label>)}

            {selected.type === "voice" ? (
              <span
                className={
                  hasPlayableHint(selected)
                    ? "text-emerald-300/80"
                    : "text-amber-300/80"
                }
              >
                {hasPlayableHint(selected) ? "Voice ready" : "Voice pending — tap ▶ or Retry TTS"}
              </span>
            ) : null}
            {selected.type === "voice" &&
            typeof selected.endMs === "number" &&
            selected.endMs > widthMs - 20 ? (
              <span className="text-amber-200/90">
                Line reaches clip end — drag earlier or shorten so it is not cut off
              </span>
            ) : null}


          </div>
          {(selected.type==='voice'||selected.type==='foley'||selected.type==='music')&&<div className="audio-note-volume flex min-w-0 flex-nowrap items-center gap-2 rounded-md border border-white/10 bg-white/[.025] px-2 py-1.5">
            <label htmlFor={`note-volume-${selected.id}`} className="shrink-0 text-xs font-medium text-white/75">Volume</label>
            <input id={`note-volume-${selected.id}`} type="range" aria-label={`${LAYER_META[selected.type].name} note volume`} aria-valuetext={`${formatGain(selected.gainDb)} decibels${!selected.enabled?', muted':''}`} min={GAIN_MIN_DB} max={GAIN_MAX_DB} step={.5} value={selected.gainDb} disabled={disabled} className="h-6 w-0 min-w-0 flex-1 accent-violet-400" onChange={event=>patchLocal(selected.id,{gainDb:Number(event.target.value)})} onPointerUp={()=>finishNoteVolume()} onKeyUp={()=>finishNoteVolume()} onBlur={()=>{if(draftRef.current)commit(draftRef.current);}}/>
            <output htmlFor={`note-volume-${selected.id}`} className="w-14 shrink-0 text-right font-mono text-xs tabular-nums text-white/80">{formatGain(selected.gainDb)} dB</output>
            <EditorTooltip content="Reset this note to its original volume"><button type="button" disabled={disabled||selected.gainDb===0} className="shrink-0 rounded border border-white/10 px-2 py-1 text-xs text-white/55 hover:bg-white/5 disabled:opacity-40"  onClick={()=>commitGain(selected.id,0)}>Reset</button></EditorTooltip>
            {(selected.type==='voice'||selected.type==='foley')&&<div className="audio-note-tools flex shrink-0 items-center gap-0.5" role="group" aria-label="Selected audio note actions">
              {onPreviewClip&&<EditorTooltip content="Stop audio preview"><button type="button" disabled={disabled||previewingId!==selected.id} aria-label="Stop audio preview"  className="audio-note-tool inline-flex items-center justify-center rounded text-white/60 hover:bg-white/10 hover:text-white disabled:opacity-25" onClick={()=>onPreviewClip(selected)}><Square size={12}/></button></EditorTooltip>}

              <EditorTooltip content={selected.enabled?'Mute note':'Unmute note'}><button type="button" disabled={disabled} aria-label={selected.enabled?'Mute selected note':'Unmute selected note'}  aria-pressed={!selected.enabled} className={cn('audio-note-tool inline-flex items-center justify-center rounded text-white/60 hover:bg-white/10 hover:text-white disabled:opacity-40',!selected.enabled&&'text-violet-300')} onClick={()=>commit(view.map(item=>item.id===selected.id?{...item,enabled:!item.enabled}:item))}>{selected.enabled?<Volume2 size={13}/>:<VolumeX size={13}/>}</button></EditorTooltip>
              <EditorTooltip content="Delete note"><button type="button" disabled={disabled} aria-label="Delete selected note"  className="audio-note-tool inline-flex items-center justify-center rounded text-white/60 hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-40" onClick={()=>{const next=view.filter(item=>item.id!==selected.id);setSelectedId(null);commit(next);}}><Trash2 size={13}/></button></EditorTooltip>
            </div>}

          </div>}
          {selected.type === "voice" && onCommitVoiceText ? (
            <div className="space-y-1.5">
              <label className="block text-[9px] font-semibold uppercase tracking-wide text-white/40">
                Commentary text
              </label>
              <textarea
                rows={2}
                disabled={disabled}
                value={voiceDraft}
                maxLength={500}
                className="w-full resize-y rounded-md border border-white/15 bg-black/50 px-2 py-1.5 text-[12px] font-medium leading-snug text-white/90 placeholder:text-white/25 focus:border-sky-400/50 focus:outline-none"
                placeholder="Edit this line, then Apply & regenerate voice"
                onChange={(e) => setVoiceDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setVoiceDraft(selected.metadata?.text?.trim() || "");
                    (e.target as HTMLTextAreaElement).blur();
                  }
                }}
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={
                    disabled ||
                    !voiceDraft.trim() ||
                    voiceDraft.trim() === (selected.metadata?.text || "").trim()
                  }
                  className="rounded-md bg-sky-500/90 px-2 py-1 text-[10px] font-semibold text-sky-950 disabled:cursor-not-allowed disabled:opacity-40"
                  onClick={() => {
                    const next = voiceDraft.trim().slice(0, 500);
                    if (!next) return;
                    onCommitVoiceText(selected, next);
                  }}
                >
                  Apply &amp; regenerate voice
                </button>
                <span className="text-[9px] text-white/30">
                  Updates the voice for this note. Its start time stays unchanged.
                </span>
              </div>
            </div>
          ) : null}
          <p className="audio-timeline-help text-xs text-white/50">
            Drag this note to change its timing. Release the volume slider to listen.
          </p>
        </div>
      ) : (
        <p className="audio-timeline-help border-t border-white/8 px-3 py-2 text-xs text-white/50">
          Drag notes to adjust timing. Select a note for more options.
        </p>
      )}
    </div>
  );
}
