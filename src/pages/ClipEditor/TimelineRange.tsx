import {Blend} from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { dragTimelineRange,transitionRangeAtBoundary, type RangeMode } from "./timelineDrag";
interface Props {
  label: string;
  marker?:boolean;
  anchor?:number;
  frameMs?:number;
  start: number;
  end: number;
  total: number;
  limit?: number;
  minimum?: number;
  disabled?: boolean;
  selected?: boolean;
  alignmentFeedback?:number;
  onSelect: () => void;
  onCommit: (start: number, end: number) => void;
  onReorder?: (deltaFraction: number) => void;
  onPreview?: (time: number) => void;
}
export function TimelineRange({
  label,
  marker=false,
  anchor,
  frameMs=1000/30,
  start,
  end,
  total,
  limit = total,
  minimum = 0,
  disabled,
  selected,
  alignmentFeedback,
  onSelect,
  onCommit,
  onReorder,
  onPreview,
}: Props) {
  const element=useRef<HTMLDivElement|null>(null);
  useEffect(()=>{
    if(!alignmentFeedback||!element.current?.animate)return;
    const reduced=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const animation=element.current.animate([{boxShadow:'0 0 0 2px rgba(167,139,250,.85)',filter:'brightness(1.25)'},{boxShadow:'0 0 0 0 rgba(167,139,250,0)',filter:'brightness(1)'}],{duration:reduced?1:700,easing:'ease-out'});
    return()=>animation.cancel();
  },[alignmentFeedback]);
  const [draft, setDraft] = useState<{ start: number; end: number } | null>(
    null,
  );
  const drag = useRef<{
    x: number;
    width: number;
    mode: RangeMode;
    value: { start: number; end: number };
    delta: number;
  } | null>(null);
  const range = draft ?? { start, end };
  const junction=anchor??(start+end)/2;
  const begin = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    event.currentTarget.focus({preventScroll:true});
    onSelect();
    const target = event.target as HTMLElement;
    const mode = (target.closest("[data-edge]")?.getAttribute("data-edge") ??
      "move") as RangeMode;
    drag.current = {
      x: event.clientX,
      width: event.currentTarget.parentElement!.getBoundingClientRect().width,
      mode,
      value: { start, end },
      delta: 0,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const active = drag.current;
    if (!active) return;
    active.delta = (event.clientX - active.x) / active.width;
    if(marker&&active.mode==='move')return;
    active.value = marker?transitionRangeAtBoundary(junction,(end-start)+active.delta*total*(active.mode==='start'?-2:2),frameMs):dragTimelineRange(
      start,
      end,
      active.delta * total,
      limit,
      active.mode,
      frameMs,
      minimum,
    );
    setDraft(active.value);
    onPreview?.(
      active.mode === "end"
        ? Math.max(active.value.start, active.value.end - 1000 / 30)
        : active.value.start + 1000 / 30,
    );
  };
  const finish = (event: PointerEvent<HTMLDivElement>, cancel = false) => {
    const active = drag.current;
    if (!active) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    setDraft(null);
    if (cancel) return;
    if(marker&&active.mode==='move'){onPreview?.(junction);return;}
    if (Math.abs(event.clientX - active.x) < 3) {
      onPreview?.(start);
      return;
    }
    if (active.mode === "move" && onReorder) onReorder(active.delta);
    else onCommit(active.value.start, active.value.end);
  };
  return (
    <div
      ref={element}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-pressed={selected}
      data-timeline-layer
      title={marker?`${label}: ${(range.start/1000).toFixed(2)} to ${(range.end/1000).toFixed(2)}s. Fixed at the clip junction. Drag either edge or use Left/Right to adjust its duration.`:`${label}: ${(range.start / 1000).toFixed(2)} to ${(range.end / 1000).toFixed(2)}s. Drag to ${onReorder ? "reorder" : "move"}; drag edges to trim. Arrow keys move; Shift + arrows trim the end.`}
      className={`timeline-range ${marker?"is-marker":""} ${selected ? "is-selected" : ""}`}
      style={{
        left: `${(range.start / total) * 100}%`,
        width: `${Math.max(0.5, ((range.end - range.start) / total) * 100)}%`,
        touchAction: "none",
      }}
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={(event) => finish(event)}
      onPointerCancel={(event) => finish(event, true)}
      onKeyDown={(event) => {
        if (disabled || !["ArrowLeft", "ArrowRight"].includes(event.key))
          return;
        event.preventDefault();
        event.stopPropagation();
        onSelect();
        if(marker){const next=transitionRangeAtBoundary(junction,end-start+(event.key==='ArrowLeft'?-1:1)*frameMs,frameMs);onCommit(next.start,next.end);return;}
        const delta = ((event.key === "ArrowLeft" ? -1 : 1) * 1000) / 30;
        if (onReorder && !event.shiftKey)
          onReorder(event.key === "ArrowLeft" ? -0.001 : 0.001);
        else {
          const next = dragTimelineRange(
            start,
            end,
            delta,
            limit,
            event.shiftKey ? "end" : "move",
            1000 / 30,
            minimum,
          );
          onCommit(next.start, next.end);
        }
      }}
    >
      <span
        data-edge="start"
        className="timeline-range-handle"
        aria-hidden="true"
      />
      <span className={`pointer-events-none min-w-0 flex-1 truncate ${marker?"flex items-center justify-center px-0":"px-3"}`}>{marker?<Blend size={10} aria-hidden="true" className="shrink-0"/>:label}</span>
      <span
        data-edge="end"
        className="timeline-range-handle end"
        aria-hidden="true"
      />
      {draft && (
        <output className="timeline-range-time">
          {(range.start / 1000).toFixed(2)}–{(range.end / 1000).toFixed(2)}s
        </output>
      )}
    </div>
  );
}
