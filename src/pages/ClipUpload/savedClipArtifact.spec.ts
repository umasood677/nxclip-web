import { test } from "node:test";
import assert from "node:assert/strict";
import { readCurrentClipArtifact } from "./savedClipArtifact";
const ready = {
  title: "UAT / exact version",
  clipExportReady: true,
  clipDraftHash: "saved-hash",
  renderJobId: "render-one",
};
test("exports the current saved video with no rendering or generation operation", async () => {
  const reads: string[] = [];
  const blob = new Blob(["saved video"], { type: "video/mp4" });
  const result = await readCurrentClipArtifact("clip", {
    readSaved: async (id) => {
      reads.push(`saved:${id}`);
      return ready;
    },
    readArtifact: async (id) => {
      reads.push(`artifact:${id}`);
      return blob;
    },
  });
  assert.deepEqual(reads, ["saved:clip", "artifact:clip", "saved:clip"]);
  assert.equal(result.blob, blob);
  assert.equal(result.fileName, "UAT - exact version.mp4");
});
test("does not fetch artifacts for an unrendered or unversioned saved state", async () => {
  for (const state of [
    { ...ready, clipExportReady: false },
    { ...ready, renderJobId: undefined },
    { ...ready, clipDraftHash: undefined },
  ])
    await assert.rejects(() =>
      readCurrentClipArtifact("clip", {
        readSaved: async () => state,
        readArtifact: async () => {
          assert.fail("Stale artifact fetched");
          return new Blob();
        },
      }),
    );
});
test("rejects draft or render changes during video download", async () => {
  for (const after of [
    { ...ready, clipDraftHash: "new-draft" },
    { ...ready, renderJobId: "new-render" },
    { ...ready, clipExportReady: false },
  ]) {
    let reads = 0;
    await assert.rejects(
      () =>
        readCurrentClipArtifact("clip", {
          readSaved: async () => (++reads === 1 ? ready : after),
          readArtifact: async () =>
            new Blob(["old video"], { type: "video/mp4" }),
        }),
      /changed while preparing/,
    );
  }
});
test("network errors and invalid video bytes never produce an export", async () => {
  for (const blob of [
    new Blob([], { type: "video/mp4" }),
    new Blob(["error"], { type: "application/json" }),
  ])
    await assert.rejects(
      () =>
        readCurrentClipArtifact("clip", {
          readSaved: async () => ready,
          readArtifact: async () => blob,
        }),
      /unavailable/,
    );
  await assert.rejects(
    () =>
      readCurrentClipArtifact("clip", {
        readSaved: async () => ready,
        readArtifact: async () => {
          throw Error("network failed");
        },
      }),
    /network failed/,
  );
});
