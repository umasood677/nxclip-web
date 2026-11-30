import { test } from "node:test";
import assert from "node:assert/strict";
import {
  openGeneratedEditingProject,
  type GeneratedClipImport,
} from "./generatedClipProject";
test("completed animation imports through one stable project intent, including retry after a lost response", async () => {
  const calls: GeneratedClipImport[] = [];
  const source = {
    id: "saved-animation",
    status: "draft",
    storageKey: "generated/immutable.mp4",
    clipEditSpec: { aspect: "9:16", animate: { mode: "i2v" } },
  };
  const create = async (request: GeneratedClipImport) => {
    calls.push(request);
    return { id: "same-editing-project" };
  };
  assert.equal(
    (await openGeneratedEditingProject(source, create)).id,
    (await openGeneratedEditingProject(source, create)).id,
  );
  assert.deepEqual(calls[0], {
    requestId: source.id,
    sourceContentIds: [source.id],
    aspect: "9:16",
  });
  assert.deepEqual(calls[0], calls[1]);
  assert.equal(source.storageKey, "generated/immutable.mp4");
});
test("unfinished, failed and unsupported animation outputs never submit imports", async () => {
  const create = async () => {
    assert.fail("Must not import an unavailable output");
    return { id: "never" };
  };
  for (const source of [
    { id: "pending", status: "processing", aspectRatio: "9:16" },
    {
      id: "failed",
      status: "generation_failed",
      storageKey: "old.mp4",
      aspectRatio: "9:16",
    },
    {
      id: "queued",
      status: "draft",
      renderStatus: "queued",
      storageKey: "old.mp4",
      aspectRatio: "9:16",
    },
    {
      id: "unsupported",
      status: "draft",
      storageKey: "ready.mp4",
      aspectRatio: "3:4",
    },
  ])
    await assert.rejects(() => openGeneratedEditingProject(source, create));
});
