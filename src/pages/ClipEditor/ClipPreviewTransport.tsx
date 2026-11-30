import {EditorTooltip} from './EditorTooltip';
import { useEffect, useRef, useState } from "react";
import { createPreviewScrubber } from "./previewScrub";
import type { CSSProperties } from "react";
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize,
  SquareDashed,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
export function ClipPreviewTransport({
  playing,
  muted,
  time,
  duration,
  disabled,
  onToggle,
  onStop,
  onRestart,
  onMute,
  onFullscreen,
  safeAreas,
  onSafeAreas,
  details,
  canPreviewRendered=false,previewMode,onCompareMode,
  onSeek,
  onScrubStart,
  onScrubEnd,
  seekReady,
}: {
  safeAreas?: boolean;
  onSafeAreas?: () => void;
  details?: string;
  rendered?:boolean;canPreviewRendered?:boolean;onPreviewMode?:(rendered:boolean)=>void;
  previewMode?:'original'|'edit'|'rendered';onCompareMode?:(mode:'original'|'edit'|'rendered')=>void;
  playing: boolean;
  muted: boolean;
  time: number;
  duration: number;
  disabled: boolean;
  onToggle: () => void;
  onStop: () => void;
  onRestart: () => void;
  onMute: () => void;
  onFullscreen: () => void;
  onSeek: (seconds: number) => void;
  onScrubStart?: () => void;
  onScrubEnd?: (resume: boolean) => void;
  seekReady?: () => boolean;
}) {
  const length = Math.max(0, Number.isFinite(duration) ? duration : 0),
    position = Math.max(0, Math.min(length, Number.isFinite(time) ? time : 0));
  const [scrubbing, setScrubbing] = useState(false),
    [draftTime, setDraftTime] = useState(0);
  const active = useRef(false),
    wasPlaying = useRef(false),
    latest = useRef({ onSeek, seekReady });
  latest.current = { onSeek, seekReady };
  const queue = useRef<ReturnType<typeof createPreviewScrubber> | null>(null);
  if (!queue.current)
    queue.current = createPreviewScrubber(
      (value) => latest.current.onSeek(value),
      () => latest.current.seekReady?.() ?? true,
      (callback) => window.requestAnimationFrame(callback),
      (id) => window.cancelAnimationFrame(id),
    );
  useEffect(() => () => queue.current?.cancel(), []);
  const begin = () => {
    if (active.current) return;
    active.current = true;
    wasPlaying.current = playing;
    setDraftTime(position);
    setScrubbing(true);
    onScrubStart?.();
  };
  const finish = (value: number) => {
    queue.current?.flush(value);
    if (!active.current) return;
    active.current = false;
    setScrubbing(false);
    onScrubEnd?.(wasPlaying.current && value < length - 0.03);
  };
  const displayed = scrubbing ? draftTime : position;
  const format = (value: number) =>
    `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, "0")}`;
  return (
    <div
      className="clip-preview-transport w-full space-y-0.5 px-1 py-0.5"
      role="group"
      aria-label="Clip playback controls"
    >
      <input
        type="range"
        aria-label="Seek clip preview"
        min={0}
        max={length || 1}
        step={0.01}
        value={displayed}
        disabled={disabled || !length}
        onPointerDown={begin}
        onPointerUp={(event) => finish(Number(event.currentTarget.value))}
        onPointerCancel={(event) => finish(Number(event.currentTarget.value))}
        onKeyDown={(event) => {
          if (
            [
              "ArrowLeft",
              "ArrowRight",
              "Home",
              "End",
              "PageUp",
              "PageDown",
            ].includes(event.key)
          )
            begin();
        }}
        onKeyUp={(event) => finish(Number(event.currentTarget.value))}
        onBlur={(event) => {
          if (active.current) finish(Number(event.currentTarget.value));
        }}
        onChange={(event) => {
          const value = Number(event.target.value);
          setDraftTime(value);
          queue.current?.queue(value);
        }}
        className="block w-full cursor-pointer"
        style={
          {
            "--clip-progress": `${length ? (displayed / length) * 100 : 0}%`,
          } as CSSProperties
        }
      />
      <div className="clip-transport-controls flex flex-wrap items-center gap-1">
        <EditorTooltip content="Back to start"><Button
          size="icon-sm"
          variant="ghost"
          aria-label="Back to start"

          disabled={disabled}
          onClick={onRestart}
        >
          <RotateCcw size={14} />
        </Button></EditorTooltip>
        <EditorTooltip content={playing ? "Pause" : "Play"}><Button
          size="icon-sm"
          variant="ghost"
          className="clip-transport-play text-primary hover:bg-primary/15"
          aria-label={playing ? "Pause clip" : "Play clip"}

          disabled={disabled}
          onClick={onToggle}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />}
        </Button></EditorTooltip>
        <EditorTooltip content="Stop"><Button
          size="icon-sm"
          variant="ghost"
          aria-label="Stop clip"

          disabled={disabled}
          onClick={onStop}
        >
          <Square size={13} />
        </Button></EditorTooltip>
        <span
          className="min-w-0 flex-1 whitespace-nowrap text-center text-[11px] tabular-nums text-muted-foreground"
          aria-label="Playback time"
        >
          {format(displayed)} / {format(length)}
        </span>
        <EditorTooltip content={muted ? "Unmute" : "Mute"}><Button
          size="icon-sm"
          variant="ghost"
          aria-label={muted ? "Unmute clip" : "Mute clip"}

          aria-pressed={muted}
          disabled={disabled}
          onClick={onMute}
        >
          {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
        </Button></EditorTooltip>
        {details && (
          <EditorTooltip content={details}><Button
            size="icon-sm"
            variant="ghost"
            aria-label="Clip details"

          >
            <Info size={14} />
          </Button></EditorTooltip>
        )}
        {onCompareMode?<div role="group" aria-label="Preview comparison" className="clip-preview-mode-group">{(['original','edit','rendered'] as const).map(mode=><button key={mode} type="button" aria-pressed={previewMode===mode} disabled={mode==='rendered'&&!canPreviewRendered} onClick={()=>onCompareMode(mode)} className="clip-preview-mode-option">{mode==='original'?'Original':mode==='edit'?'Edit':'Rendered'}</button>)}</div>:null}
        {onSafeAreas && (
          <EditorTooltip content="Safe areas: keeps text and graphics inside the visible frame"><Button
            size="icon-sm"
            variant="ghost"
            aria-label="Show safe areas"

            aria-pressed={safeAreas}
            onClick={onSafeAreas}
            className={safeAreas ? "text-primary" : undefined}
          >
            <SquareDashed size={14} />
          </Button></EditorTooltip>
        )}
        <EditorTooltip content="Fullscreen"><Button
          size="icon-sm"
          variant="ghost"
          aria-label="Fullscreen preview"

          disabled={disabled}
          onClick={onFullscreen}
        >
          <Maximize size={14} />
        </Button></EditorTooltip>
      </div>
    </div>
  );
}
