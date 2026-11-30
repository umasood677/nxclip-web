export type RangeMode = "move" | "start" | "end";
/** Snap on the output frame clock while retaining the duration during moves. */
export function dragTimelineRange(
  start: number,
  end: number,
  delta: number,
  limit: number,
  mode: RangeMode,
  frameMs = 1000 / 30,
  minimum = 0,
) {
  const snap = (value: number) => Math.round(value / frameMs) * frameMs;
  const duration = end - start;
  if (mode === "move") {
    const next = Math.max(
      minimum,
      Math.min(limit - duration, snap(start + delta)),
    );
    return { start: next, end: next + duration };
  }
  if (mode === "start")
    return {
      start: Math.max(minimum, Math.min(end - frameMs, snap(start + delta))),
      end,
    };
  return {
    start,
    end: Math.min(limit, Math.max(start + frameMs, snap(end + delta))),
  };
}

/** Keep the transition centered at its junction; only its duration is editable. */
export function transitionRangeAtBoundary(boundary:number,duration:number,frameMs=1000/30) {
 const frames=Math.max(3,Math.round(duration/frameMs));
 return {start:boundary-Math.floor(frames/2)*frameMs,end:boundary+Math.ceil(frames/2)*frameMs};
}
