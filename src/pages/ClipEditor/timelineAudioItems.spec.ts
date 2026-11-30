import { test } from "node:test";
import assert from "node:assert/strict";
import { timelineAudioItems } from "./timelineAudioItems";
test("overview reads actual EDL timing, text and mute state without inventing waveforms", () => {
  const edl = [
    {
      id: "voice",
      type: "voice",
      startMs: 400,
      endMs: 1800,
      enabled: false,
      metadata: { text: "Exact commentary" },
    },
    { id: "music", type: "music", startMs: 0 },
  ];
  const items = timelineAudioItems(edl, 2000);
  assert.deepEqual(
    items.map((item) => [item.label, item.startMs, item.endMs, item.enabled]),
    [
      ["Exact commentary", 400, 1800, false],
      ["music", 0, 2000, true],
    ],
  );
  assert.equal(edl[1].endMs, undefined);
});
test("unreadable or out-of-window timing does not fabricate an audio cue", () => {
  assert.deepEqual(
    timelineAudioItems(
      [
        { id: "x", type: "voice", startMs: NaN },
        { id: "y", type: "voice", startMs: 2500, endMs: 3000 },
        { id: "z", type: "unsupported", startMs: 0 },
      ],
      2000,
    ),
    [],
  );
});
