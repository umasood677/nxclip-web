import assert from "node:assert/strict";
import { test } from "node:test";
import { dragTimelineRange,transitionRangeAtBoundary } from "./timelineDrag";
import { createPreviewScrubber } from "./previewScrub";
test("dragging a layer retains its duration and clamps inside the timeline", () => {
  const next = dragTimelineRange(1000, 3000, 2000, 10000, "move");
  assert.equal(next.start, 3000);
  assert.equal(next.end, 5000);
  assert.deepEqual(dragTimelineRange(1000, 3000, 20000, 10000, "move"), {
    start: 8000,
    end: 10000,
  });
  assert.deepEqual(dragTimelineRange(1000, 3000, -5000, 10000, "move"), {
    start: 0,
    end: 2000,
  });
});
test("edge trim cannot cross the opposite edge and uses exact frames", () => {
  const next = dragTimelineRange(1000, 3000, 10000, 10000, "start");
  assert.ok(Math.abs(next.start - (3000 - 1000 / 30)) < 0.001);
  assert.equal(next.end, 3000);
  const end = dragTimelineRange(1000, 3000, -10000, 10000, "end");
  assert.ok(end.end > 1000);
  assert.equal(end.start, 1000);
  const snapped = dragTimelineRange(0, 1000, 111, 10000, "move");
  assert.equal(snapped.start, 100);
  assert.equal(snapped.end, 1100);
});
test("scrubbing coalesces moves while decoder seeks and commits the final position", () => {
  let frame: (() => void) | undefined,
    ready = false;
  const seeks: number[] = [];
  const queue = createPreviewScrubber(
    (value) => seeks.push(value),
    () => ready,
    (callback) => {
      frame = callback;
      return 1;
    },
    () => {
      frame = undefined;
    },
  );
  queue.queue(1);
  queue.queue(2);
  frame?.();
  assert.deepEqual(seeks, []);
  queue.queue(3);
  ready = true;
  frame?.();
  assert.deepEqual(seeks, [3]);
  queue.queue(4);
  queue.flush(5);
  assert.deepEqual(seeks, [3, 5]);
  assert.equal(frame, undefined);
  queue.queue(6);
  queue.cancel();
  assert.equal(frame, undefined);
});

test('video trim restores available source range without selecting negative source time',()=>{const next=dragTimelineRange(0,2000,-500,3000,'start',1000/30,-1000);assert.ok(Math.abs(next.start+500)<.001);assert.equal(next.end,2000);const restored=dragTimelineRange(0,2000,5000,3000,'end');assert.equal(restored.end,3000);});

test('transition duration adjustments keep a fixed junction on both even and odd frame counts',()=>{
 for(const duration of [100,400,433.333333,800]){const next=transitionRangeAtBoundary(5200,duration);assert.ok(next.start<5200&&next.end>5200);assert.ok(Math.abs((next.end-next.start)-Math.round(duration*30/1000)*1000/30)<.001);}
 assert.deepEqual(transitionRangeAtBoundary(5200,800),{start:4800,end:5600});
});
