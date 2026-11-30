import {junctionReviewFrame,protectedAudioEndMs} from './automaticTransitionAssistance';
import {TransitionPicker,TransitionParameters} from './TransitionPicker';
import {TransitionAssistance} from './TransitionAssistance';
import {measuredSourceBound} from './beatAlignmentFeedback';
import {TRANSITION_EFFECTS,transitionOptions,type TransitionOptions} from '@/lib/storyCore/contracts/transition-catalog';
import {selectedTransitionDuration} from './timelineTransitionOptions';
import {timelinePlaybackFrame,timelineSourceFrameRange} from "./timelinePlayhead";
import {addRequestedTransition,resizeJunctionTransition,type RequestedTransition} from './requestedTransition';
import {EditorTooltip} from './EditorTooltip';
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Copy,
  Scissors,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Undo2,
  Redo2,
  Info,
  Layers,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  clipTransitionPlan,
  clipSourcesAtFrame,
} from "@/lib/storyCore/contracts/clip-transitions";
import {
  editManualTimeline,
  type ManualTimeline,
  type ManualClip,
  type ManualJoin,
  type TimelineCommand,
} from "./manualTimeline";
import { waveformPath, type SourceWaveform } from "./audioWaveform";
import { clipOutputDurationMs } from "@/lib/storyCore/contracts/clip-video";
import { TimelineRange } from "./TimelineRange";
import { timelineAudioItems } from "./timelineAudioItems";

interface Props {
  onPlayPreview?:()=>void;
  automaticAssistanceRequest?:string;
  appliedTimeline?:ManualTimeline|null;
  requestedTransition?:RequestedTransition;
  sources: Array<Omit<ManualClip, "instanceId"> & { instanceId?: string }>;
  transitions: Array<TransitionOptions & { afterIndex: number; type: string; durationMs?: number;preserveDuration?:boolean }>;
  overlays: Array<{ id: string; text: string; startMs: number; endMs: number }>;
  graphics?: Array<{ id: string; startMs: number; endMs: number }>;
  audioEdl?: unknown;
  onLayerSelect?: (kind: "text" | "graphic", id: string) => void;
  onLayerTiming?: (
    kind: "text" | "graphic",
    id: string,
    startMs: number,
    endMs: number,
  ) => void;
  onDraftChange?: (state: ManualTimeline | null) => void;
  onEditAudio?: () => void;
  mediaProjectId?: string;
  audioLabel?: string;
  musicUrl?:string;
  musicTiming?:{startMs:number;endMs?:number};
  playbackSpeed?: number;
  disabled?: boolean;
  waveforms?: Record<string, SourceWaveform>;
  waveformStatus?:Record<string,'loading'|'error'>;
  onRetryWaveform?:()=>void;
  sourceTimeMs?: number;
  timelineTimeMs?: number;
  previewSourceId?: string;
  onSave: (state: ManualTimeline) => Promise<void>;
  onDirtyChange?: (dirty: boolean) => void;
  onSeek: (source: ManualClip, timeMs: number, timelineMs?:number) => void;
}
export function ManualTimelinePanel({
  onPlayPreview,
  automaticAssistanceRequest,
  appliedTimeline,
  sources,
  requestedTransition,
  transitions,
  overlays,
  graphics = [],
  audioEdl,
  onLayerSelect,
  onLayerTiming,
  onDraftChange,
  onEditAudio,
  mediaProjectId,
  musicUrl,
  musicTiming,
  audioLabel: _audioLabel,
  playbackSpeed = 1,
  disabled,
  onSave: _onSave,
  onDirtyChange,
  onSeek,
  sourceTimeMs,
  timelineTimeMs,
  previewSourceId,
  waveforms = {},
  waveformStatus = {},
  onRetryWaveform,
}: Props) {
  const initial = () => ({
    sources: sources.map((s) => ({
      ...s,
      instanceId: s.instanceId ?? crypto.randomUUID(),
    })),
    transitions: transitions.map((t) => ({
      ...t,
      type: t.type as ManualJoin["type"],
      ...(t.preserveDuration?{preserveDuration:true}:{}),
    })),
  });
  const [state, setState] = useState<ManualTimeline>(initial),
    [past, setPast] = useState<ManualTimeline[]>([]),
    [future, setFuture] = useState<ManualTimeline[]>([]);
  const [selected, setSelected] = useState(0),
    [splitMs, setSplitMs] = useState(0);
  const saving = Boolean(disabled);
  const [activeLayer, setActiveLayer] = useState<{
    kind: "text" | "graphic";
    id: string;
  } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [alignmentFeedback,setAlignmentFeedback]=useState<{afterIndex:number;sequence:number}|null>(null);
  const savedState=useRef(state);
  const matchesApplied=JSON.stringify(appliedTimeline??savedState.current)===JSON.stringify(state);
  const draftCallbacks=useRef({onDirtyChange,onDraftChange});draftCallbacks.current={onDirtyChange,onDraftChange};
  useEffect(() => {
    const pending=dirty&&!matchesApplied;
    draftCallbacks.current.onDirtyChange?.(pending);
    draftCallbacks.current.onDraftChange?.(pending ? state : null);
    if(dirty&&matchesApplied)setDirty(false);
  }, [dirty, state, matchesApplied]);
  useEffect(() => () => draftCallbacks.current.onDirtyChange?.(false), []);
  const [frame, setFrame] = useState(0),
    [zoom, setZoom] = useState(1);
  const sourceSignature = JSON.stringify({ sources, transitions });
  useEffect(() => {
    if (!dirty) {
      const restored=initial();savedState.current=restored;setState(restored);
      setPast([]);
      setFuture([]);
    }
  }, [sourceSignature]); // preserve an in-progress local edit
  const selectedClip = state.sources[selected];
  const sourceBounds = useRef<Record<string, number>>({});
  for (const source of sources)
    sourceBounds.current[source.contentId] = measuredSourceBound(sourceBounds.current[source.contentId],source.outMs,waveforms[source.contentId]?.durationMs);
  const plan = useMemo(() => {
    try {
      return clipTransitionPlan(state.sources, state.transitions);
    } catch {
      return null;
    }
  }, [state]);
  const outputDuration = plan
    ? clipOutputDurationMs(
        0,
        (plan.durationFrames * 1000) / 30,
        playbackSpeed,
      ) / 1000
    : 0;
  const selectedStart = selected
    ? (plan?.joins[selected - 1]?.offsetFrame ?? 0)
    : 0;
  useEffect(() => {
    if (selectedClip)
      setSplitMs(selectedClip.inMs + ((frame - selectedStart) * 1000) / 30);
  }, [frame, selectedStart, selectedClip?.instanceId]);
  useEffect(() => {
    if(!plan)return;
    if(timelineTimeMs!==undefined){setFrame(Math.max(0,Math.min(plan.durationFrames-1,Math.round(timelineTimeMs*playbackSpeed*30/1000))));return;}
    if(sourceTimeMs===undefined)return;
    setFrame(previous=>timelinePlaybackFrame(plan,previewSourceId,sourceTimeMs,previous)??previous);
  },[sourceTimeMs,previewSourceId,plan,timelineTimeMs,playbackSpeed]);
  const seek = (next: number, selectSource = true) => {
    if (!plan) return;
    setFrame(next);
    const active = clipSourcesAtFrame(plan, next).at(-1);
    if (active) {
      if (selectSource) setSelected(active.index);
      onSeek(active.source, active.sourceTimeMs,next*1000/30/playbackSpeed);
    }
  };
  const commit = (next: ManualTimeline) => {
    if (disabled || saving) return;
    if(JSON.stringify(next)===JSON.stringify(state))return;
    setPast((p) => [...p.slice(-99), state]);
    setState(next);
    setFuture([]);
    setDirty(true);
  };
  const command = (value: TimelineCommand) => {
    if (disabled || saving) return;
    try {
      const next = editManualTimeline(state, value);
      commit(next);
      const position = next.sources.findIndex(
        (source) => source.instanceId === value.id,
      );
      setSelected(
        position >= 0 ? position : Math.min(selected, next.sources.length - 1),
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not edit timeline",
      );
    }
  };
  const handledRequest=useRef<string|null>(null);
  useEffect(()=>{
    if(!requestedTransition||handledRequest.current===requestedTransition.id||disabled)return;
    handledRequest.current=requestedTransition.id;
    try{const added=addRequestedTransition(state,requestedTransition,playbackSpeed);commit(added.state);setSelected(added.afterIndex);setActiveLayer(null);toast.success('Transition added. Review the timeline, then Apply Changes.');}catch(error){toast.error(error instanceof Error?error.message:'Could not add transition.');}
  },[requestedTransition,disabled]);
  const rail = (start: number, length: number) => ({
    left: `${(start / Math.max(1, plan?.durationFrames ?? 1)) * 100}%`,
    width: `${(length / Math.max(1, plan?.durationFrames ?? 1)) * 100}%`,
  });
  return (
    <section
      className="clip-timeline rounded-xl border border-border bg-card p-3 space-y-2"
      aria-label="Clip timeline"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Layers size={14} className="text-violet-300" />
        <h2 className="mr-auto text-xs font-semibold">
          Timeline{" "}
          <span className="ml-2 font-normal text-muted-foreground">
            {outputDuration.toFixed(2)}s · 30 fps
            {playbackSpeed !== 1 ? ` · ${playbackSpeed}×` : ""}
          </span>
        </h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Zoom timeline out"
          disabled={zoom === 1}
          onClick={() => setZoom((n) => Math.max(1, n - 1))}
        >
          <ZoomOut />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Zoom timeline in"
          disabled={zoom === 8}
          onClick={() => setZoom((n) => Math.min(8, n + 1))}
        >
          <ZoomIn />
        </Button>
        <EditorTooltip content="Undo timeline edit"><Button

          aria-label="Undo timeline edit"
          size="icon"
          variant="ghost"
          className="min-h-11 min-w-11"
          disabled={!past.length || saving}
          onClick={() => {
            const previous = past.at(-1)!;
            setFuture((f) => [state, ...f]);
            setState(previous);
            setPast((p) => p.slice(0, -1));
            setDirty(true);
          }}
        >
          <Undo2 size={13} />
        </Button></EditorTooltip>
        <EditorTooltip content="Redo timeline edit"><Button

          aria-label="Redo timeline edit"
          size="icon"
          variant="ghost"
          className="min-h-11 min-w-11"
          disabled={!future.length || saving}
          onClick={() => {
            setPast((p) => [...p, state]);
            setState(future[0]!);
            setFuture((f) => f.slice(1));
            setDirty(true);
          }}
        >
          <Redo2 size={13} />
        </Button></EditorTooltip>
        <span role="status" className="text-[11px] text-muted-foreground">
          {dirty ? "Unsaved edits" : ""}
        </span>
        <EditorTooltip content="Drag Text or Graphics to move timing. Drag either edge to trim. Drag video edges to trim or its center to reorder. Click the ruler to seek. Apply Changes saves the draft in the editor. Polish opens the final save and publish step."><button
          type="button"
          aria-label="Timeline help"

          className="text-muted-foreground"
        >
          <Info size={15} />
        </button></EditorTooltip>
      </div>
      <div
        className="overflow-x-auto rounded-lg border border-border"
        tabIndex={0}
        aria-label="Scrollable timeline tracks"
      >
        <div
          style={{ width: `${zoom * 100}%`, minWidth: 480 }}
          className="grid grid-cols-[64px_minmax(0,1fr)] gap-x-2 gap-y-2 p-3 text-xs"
        >
          <span className="text-muted-foreground">Time</span>
          <div
            className="relative h-7 cursor-crosshair border-b border-border"
            role="slider"
            aria-label="Timeline ruler"
            aria-valuemin={0}
            aria-valuemax={outputDuration}
            aria-valuenow={frame / 30 / playbackSpeed}
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                event.preventDefault();
                seek(
                  Math.max(
                    0,
                    Math.min(
                      (plan?.durationFrames ?? 1) - 1,
                      frame + (event.key === "ArrowLeft" ? -1 : 1),
                    ),
                  ),
                );
              }
            }}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              const box = event.currentTarget.getBoundingClientRect();
              seek(
                Math.max(
                  0,
                  Math.min(
                    (plan?.durationFrames ?? 1) - 1,
                    Math.round(
                      ((event.clientX - box.left) / box.width) *
                        (plan?.durationFrames ?? 1),
                    ),
                  ),
                ),
              );
            }}
            onPointerMove={(event) => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId))
                return;
              const box = event.currentTarget.getBoundingClientRect();
              seek(
                Math.max(
                  0,
                  Math.min(
                    (plan?.durationFrames ?? 1) - 1,
                    Math.round(
                      ((event.clientX - box.left) / box.width) *
                        (plan?.durationFrames ?? 1),
                    ),
                  ),
                ),
              );
            }}
          >
            <i
              className="timeline-playhead"
              style={{
                left: `${(frame / Math.max(1, plan?.durationFrames ?? 1)) * 100}%`,
              }}
            />
            {Array.from({ length: 11 }, (_, index) => (
              <div
                key={index}
                className="absolute top-0 h-3 border-l border-border text-muted-foreground"
                style={{ left: `${index * 10}%` }}
              >
                <span className={`absolute top-0 whitespace-nowrap ${index===0?'left-1':index===10?'right-1':'left-0 -translate-x-1/2'}`}>
                  {((outputDuration * index) / 10).toFixed(1)}s
                </span>
              </div>
            ))}
          </div>
          <span className="pt-2 text-muted-foreground">Video</span>
          <div className="relative h-12 rounded-md border border-white/5 bg-black/20 overflow-hidden">
            {state.sources.map((source, index) => {
              const {start,length}=plan?timelineSourceFrameRange(plan,index):{start:0,length:1};
              return (
                <TimelineRange
                  key={source.instanceId}
                  label={`${index + 1}. ${source.label ?? "Video"}`}
                  start={(start * 1000) / 30 / playbackSpeed}
                  end={((start + length) * 1000) / 30 / playbackSpeed}
                  total={outputDuration * 1000}
                  minimum={
                    (start * 1000) / 30 / playbackSpeed -
                    source.inMs / playbackSpeed
                  }
                  limit={
                    ((start + length) * 1000) / 30 / playbackSpeed +
                    ((sourceBounds.current[source.contentId] ?? source.outMs) -
                      source.outMs) /
                      playbackSpeed
                  }
                  selected={!activeLayer && selected === index}
                  disabled={disabled}
                  onSelect={() => {
                    setActiveLayer(null);
                    setSelected(index);
                  }}
                  onPreview={(time) =>
                    onSeek(
                      source,
                      Math.max(
                        0,
                        source.inMs +
                          (time - (start * 1000) / 30 / playbackSpeed) *
                            playbackSpeed,
                      ),
                    )
                  }
                  onCommit={(nextStart, nextEnd) => {
                    command({
                      type: "trim",
                      id: source.instanceId,
                      inMs:
                        source.inMs +
                        (nextStart - (start * 1000) / 30 / playbackSpeed) *
                          playbackSpeed,
                      outMs:
                        source.outMs +
                        (nextEnd -
                          ((start + length) * 1000) / 30 / playbackSpeed) *
                          playbackSpeed,
                    });
                  }}
                  onReorder={(fraction) => {
                    const direction = fraction < 0 ? -1 : 1;
                    const count = Math.min(
                      state.sources.length - 1,
                      Math.max(
                        1,
                        Math.round(Math.abs(fraction) * state.sources.length),
                      ),
                    );
                    let next = state;
                    for (let n = 0; n < count; n++)
                      next = editManualTimeline(next, {
                        type: "move",
                        id: source.instanceId,
                        delta: direction,
                      });
                    if (next !== state) {
                      commit(next);
                      setSelected(
                        next.sources.findIndex(
                          (item) => item.instanceId === source.instanceId,
                        ),
                      );
                    }
                  }}
                />
              );
            })}
            {alignmentFeedback&&plan?.joins[alignmentFeedback.afterIndex]?.durationFrames===0&&<span key={alignmentFeedback.sequence} aria-hidden="true" className="clip-aligned-cut" style={{left:`${plan.joins[alignmentFeedback.afterIndex].offsetFrame/Math.max(1,plan.durationFrames)*100}%`}}/>}
          </div>
          {plan?.joins.some(join=>join.durationFrames>0)&&<>
            <span className="pt-1 text-muted-foreground">Transitions</span>
            <div className="clip-transition-rail relative h-8 rounded-md border border-border bg-background">
              {plan.joins.filter(join=>join.durationFrames>0).map(join=><TimelineRange
                key={`${state.sources[join.afterIndex].instanceId}-transition`}
                marker
                alignmentFeedback={alignmentFeedback?.afterIndex===join.afterIndex?alignmentFeedback.sequence:undefined}
                anchor={join.preserveDuration?join.offsetFrame*1000/30/playbackSpeed:undefined}
                frameMs={1000/30/playbackSpeed}
                label={`${join.type[0].toUpperCase()+join.type.slice(1)} transition`}
                start={join.transitionStartFrame*1000/30/playbackSpeed}
                end={join.transitionEndFrame*1000/30/playbackSpeed}
                total={outputDuration*1000}
                disabled={disabled||saving}
                selected={!activeLayer&&selected===join.afterIndex}
                onSelect={()=>{setSelected(join.afterIndex);setActiveLayer(null);}}
                onPreview={time=>seek(Math.round(time*playbackSpeed*30/1000),false)}
                onCommit={(start,end)=>{try{commit(resizeJunctionTransition(state,join.afterIndex,end-start,playbackSpeed));setSelected(join.afterIndex);setActiveLayer(null);}catch(error){toast.error(error instanceof Error?error.message:'Could not adjust transition duration.');}}}
              />)}
            </div>
          </>}
          <span className="pt-1 text-muted-foreground">Text</span>
          <div className="relative h-9 rounded-md border border-white/5 bg-black/20">
            {overlays.map((layer) => (
              <TimelineRange
                key={layer.id}
                label={layer.text}
                start={layer.startMs}
                end={layer.endMs}
                total={outputDuration * 1000}
                disabled={disabled}
                selected={activeLayer?.id === layer.id}
                onSelect={() => {
                  setActiveLayer({ kind: "text", id: layer.id });
                  onLayerSelect?.("text", layer.id);
                }}
                onCommit={(start, end) =>
                  onLayerTiming?.("text", layer.id, start, end)
                }
                onPreview={(time) =>
                  seek(Math.round((time * 30 * playbackSpeed) / 1000))
                }
              />
            ))}
          </div>
          <span className="pt-1 text-muted-foreground">Graphics</span>
          <div className="relative h-9 rounded-md border border-border bg-background">
            {graphics.map((layer, index) => (
              <TimelineRange
                key={layer.id}
                label={`Image ${index + 1}`}
                start={layer.startMs}
                end={layer.endMs}
                total={outputDuration * 1000}
                disabled={disabled}
                selected={activeLayer?.id === layer.id}
                onSelect={() => {
                  setActiveLayer({ kind: "graphic", id: layer.id });
                  onLayerSelect?.("graphic", layer.id);
                }}
                onCommit={(start, end) =>
                  onLayerTiming?.("graphic", layer.id, start, end)
                }
                onPreview={(time) =>
                  seek(Math.round((time * 30 * playbackSpeed) / 1000))
                }
              />
            ))}
          </div>
          <span className="pt-1 text-muted-foreground">Sound mix</span>
          <button
            type="button"
            disabled={disabled || !onEditAudio}
            onClick={onEditAudio}
            className="flex min-h-10 flex-wrap items-center gap-2 rounded-md border border-border bg-background px-2 py-1 text-left text-xs"
            aria-label="Open sound mix timing editor"
          >
            {["voice", "foley", "music", "ambience"].map((kind) => {
              const count = timelineAudioItems(
                audioEdl,
                outputDuration * 1000,
              ).filter((item) => item.type === kind).length;
              return count > 0 ? (
                <span
                  key={kind}
                  className="rounded bg-primary/10 px-1.5 py-1 text-[11px]"
                >
                  {kind === "voice"
                    ? "Commentary"
                    : kind === "foley"
                      ? "Foley"
                      : kind === "music"
                        ? "Music"
                        : "Ambience"}{" "}
                  · {count}
                </span>
              ) : null;
            })}
            <span className="ml-auto text-primary">Edit sound mix →</span>
          </button>
          <span className="pt-1 text-muted-foreground">Source audio</span>
          <div
            className="relative h-14 overflow-hidden rounded-md border border-border bg-background"
            aria-label="Original source audio waveforms"
          >
            {state.sources.map((source, index) => {
              const waveform = waveforms[source.contentId];
              const {start,length}=plan?timelineSourceFrameRange(plan,index):{start:0,length:1};
              return (
                <div
                  key={source.instanceId}
                  className="absolute inset-y-1 overflow-hidden border-r border-border px-1 text-primary"
                  style={rail(start,length)}
                >
                  {waveform?.peaks.length ? (
                    <svg
                      aria-label="Measured source audio waveform"
                      viewBox="0 0 256 100"
                      preserveAspectRatio="none"
                      className="h-full w-full"
                    >
                      <path
                        d={waveformPath(waveform, source.inMs, source.outMs)}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1"
                      />
                    </svg>
                  ) : (
                    <span className="flex h-full items-center truncate text-muted-foreground">
                      {waveform?.hasAudio === false
                        ? "No audio"
                        : waveformStatus[source.contentId] === "loading" ? "Measuring audio..." : onRetryWaveform ? <button type="button" className="text-xs hover:text-primary" onClick={onRetryWaveform}>Retry waveform</button> : "Waveform unavailable"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {selectedClip && !activeLayer ? (
        <div className="clip-timeline-actions flex flex-wrap items-center gap-1.5 border-t border-white/5 pt-2">
          <Button
            size="sm"
            variant="outline"
            className="min-h-11 text-xs"
            disabled={disabled || saving}
            onClick={() =>
              command({
                type: "split",
                id: selectedClip.instanceId,
                atMs: splitMs,
                newId: crypto.randomUUID(),
              })
            }
          >
            <Scissors size={12} className="mr-1" />
            Split at playhead
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="min-h-11 text-xs"
            disabled={disabled || saving}
            onClick={() =>
              command({
                type: "duplicate",
                id: selectedClip.instanceId,
                newId: crypto.randomUUID(),
              })
            }
          >
            <Copy size={12} className="mr-1" />
            Duplicate
          </Button>
          <Button
            aria-label="Move selected clip earlier"
            size="icon"
            variant="ghost"
            className="min-h-11 min-w-11"
            disabled={!selected || saving}
            onClick={() => {
              command({ type: "move", id: selectedClip.instanceId, delta: -1 });
            }}
          >
            <ArrowLeft size={13} />
          </Button>
          <Button
            aria-label="Move selected clip later"
            size="icon"
            variant="ghost"
            className="min-h-11 min-w-11"
            disabled={selected >= state.sources.length - 1 || saving}
            onClick={() => {
              command({ type: "move", id: selectedClip.instanceId, delta: 1 });
            }}
          >
            <ArrowRight size={13} />
          </Button>
          <Button
            aria-label="Delete selected clip"
            size="icon"
            variant="ghost"
            className="min-h-11 min-w-11 text-rose-300"
            disabled={state.sources.length < 2 || saving}
            onClick={() => {
              command({ type: "delete", id: selectedClip.instanceId });
            }}
          >
            <Trash2 size={13} />
          </Button>
          {selected < state.sources.length - 1 ? (
            <div className="clip-join-controls ml-auto flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Transition
              <TransitionPicker disabled={disabled||saving} value={state.transitions.find(join=>join.afterIndex===selected)?.type??'cut'} onChange={type=>commit({...state,transitions:state.sources.slice(1).map((_,i)=>i===selected?{afterIndex:i,type,preserveDuration:true,durationMs:selectedTransitionDuration(type,state.transitions.find(join=>join.afterIndex===i)?.durationMs),direction:TRANSITION_EFFECTS.find(effect=>effect.id===type)?.directions[0],...(type==='mask_reveal'?{maskMode:'circle' as const}:{}),intensity:.65}:state.transitions.find(join=>join.afterIndex===i)??{afterIndex:i,type:'cut'})})}/>

              </label>
              {(state.transitions.find(join=>join.afterIndex===selected)?.type??'cut')!=='cut'&&<label className="flex items-center gap-2 text-xs text-muted-foreground">Duration
                <span className="clip-join-duration inline-flex items-center gap-1 rounded-md border border-white/10 bg-background px-2">
                  <input aria-label="Transition duration seconds" type="number" min={Number((.1/playbackSpeed).toFixed(3))} max={Number((1.2/playbackSpeed).toFixed(3))} step={.01} className="min-w-0 w-14 border-0 bg-transparent p-0 text-right text-xs tabular-nums text-foreground outline-none" defaultValue={((state.transitions.find(join=>join.afterIndex===selected)?.durationMs??400)/1000/playbackSpeed).toFixed(2)} key={`${selected}:${state.transitions.find(join=>join.afterIndex===selected)?.durationMs}:${playbackSpeed}`} disabled={disabled||saving} onKeyDown={event=>{if(event.key==='Enter')event.currentTarget.blur();}} onBlur={event=>{
                    if(event.target.value===event.target.defaultValue)return;
                    const seconds=Number(event.target.value),join=plan?.joins[selected];
                    try{if(!join||!Number.isFinite(seconds)||seconds<=0)throw Error('Choose a valid transition duration.');commit(resizeJunctionTransition(state,selected,seconds*1000,playbackSpeed));}catch(error){event.target.value=event.target.defaultValue;toast.error(error instanceof Error?error.message:'Could not resize transition.');}
                  }}/><span className="text-[11px]">s</span>
                </span>
              </label>}
              {state.transitions.find(join=>join.afterIndex===selected)?.type!=='cut'&&<TransitionParameters type={state.transitions.find(join=>join.afterIndex===selected)?.type??'cut'} value={state.transitions.find(join=>join.afterIndex===selected)??{}} disabled={disabled||saving} onChange={options=>commit({...state,transitions:state.transitions.map(join=>join.afterIndex===selected?{...join,...transitionOptions(options)}:join)})}/>}
            </div>
          ) : null}
        </div>
      ) : null}
      {state.sources.length>1&&<TransitionAssistance protectedEndMs={protectedAudioEndMs(audioEdl,outputDuration*1000)} onPlayResult={()=>{seek(0,false);onPlayPreview?.();}} automaticRequest={automaticAssistanceRequest} draftPending={dirty&&!matchesApplied} projectId={mediaProjectId} state={state} selected={Math.min(selected,state.sources.length-2)} speed={playbackSpeed} bounds={sourceBounds.current} musicUrl={musicUrl} musicTiming={musicTiming} disabled={disabled||saving} onCommit={(next,alignedAfterIndex)=>{commit(next);if(alignedAfterIndex!==undefined){setSelected(alignedAfterIndex);setActiveLayer(null);setAlignmentFeedback(previous=>({afterIndex:alignedAfterIndex,sequence:(previous?.sequence??0)+1}));}}} onSeek={ms=>seek(Math.round(ms*playbackSpeed*30/1000))} onReviewJoin={index=>{setActiveLayer(null);setSelected(index);seek(junctionReviewFrame(state,index),false);setAlignmentFeedback(previous=>({afterIndex:index,sequence:(previous?.sequence??0)+1}));}} onMask={options=>commit({...state,transitions:state.transitions.map(join=>join.afterIndex===selected?{...join,...options}:join)})}/>}
    </section>
  );
}
