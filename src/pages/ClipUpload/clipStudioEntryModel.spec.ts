import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clipProjectHref,
  clipModeForPlan,
  clipStudioV3Enabled,
  clipCreationMode,
  clipWorkspaceHref,
  recentClipDuration,
  clipStudioModes,
  clipProjectStatus,
  clipEntryMode,
} from "./clipStudioEntryModel";
test("Image Studio handoff opens animation directly without forcing a second entry screen", () => {
  assert.equal(
    clipEntryMode(new URLSearchParams("source=image-studio&asset=owned-image")),
    "animate",
  );
  assert.equal(clipEntryMode(new URLSearchParams("source=image-studio")), null);
  assert.equal(
    clipEntryMode(
      new URLSearchParams("source=image-studio&asset=owned-image&mode=ai"),
    ),
    "ai",
  );
  assert.equal(clipEntryMode(new URLSearchParams()), null);
});
test("unfinished animation projects reopen their retained job instead of an empty editor", () => {
  const href = clipProjectHref({
    id: "job-project",
    clipEditSpec: { sourceContentId: "image", animate: { mode: "i2v" } },
  });
  const url = new URL(href, "https://nxclip.test");
  assert.equal(url.searchParams.get("clip"), "job-project");
  assert.equal(url.searchParams.get("mode"), "ai");
  assert.match(
    clipProjectHref({ id: "ready", storageKey: "generated/ready.mp4" }),
    /\/ready\/edit/,
  );
  assert.match(
    clipProjectHref({
      id: "generated",
      storageKey: "generated/ready.mp4",
      clipEditSpec: { animate: { mode: "i2v" } },
    }),
    /clip=generated/,
  );
});
test("V3 stays opt-in and preserves unknown legacy query parameters", () => {
  assert.equal(clipStudioV3Enabled(undefined), false);
  assert.equal(clipStudioV3Enabled("false"), false);
  assert.equal(clipStudioV3Enabled("true"), true);
  assert.equal(clipCreationMode("animate"), "animate");
  assert.equal(clipCreationMode("unknown"), null);
});
test("all creation actions open distinct workspaces and handoffs retain the owned asset identity", () => {
  assert.equal(
    new Set(clipStudioModes.map((mode) => clipWorkspaceHref(mode.id))).size,
    3,
  );
  const url = new URL(
    clipWorkspaceHref("animate", "owned-image"),
    "https://nxclip.test",
  );
  assert.equal(url.searchParams.get("asset"), "owned-image");
  assert.equal(url.searchParams.get("mode"), "animate");
});
test("project duration uses persisted trim state and never fabricates unknown media metadata", () => {
  assert.equal(recentClipDuration({}), null);
  assert.equal(
    recentClipDuration({ clipEditSpec: { inMs: 1000, outMs: 62500 } }),
    "1:02",
  );
  assert.equal(
    recentClipDuration({
      clipEditSpec: {
        inMs: 0,
        outMs: 6000,
        extras: { editorVideo: { version: 1, speed: 2 } },
      },
    }),
    "0:03",
  );
  assert.equal(
    recentClipDuration({
      clipEditSpec: {
        inMs: 0,
        outMs: 6000,
        extras: { editorVideo: { version: 1, speed: NaN } },
      },
    }),
    null,
  );
});
test("project states reflect saved execution/render state rather than draft alone", () => {
  assert.equal(
    clipProjectStatus({ status: "draft", renderStatus: "queued" }).label,
    "Processing",
  );
  assert.equal(
    clipProjectStatus({ status: "draft", clipExportReady: true }).label,
    "Ready",
  );
  assert.equal(
    clipProjectStatus({ status: "draft", renderStatus: "failed" }).label,
    "Failed",
  );
  assert.equal(
    clipProjectStatus({
      status: "generation_failed",
      clipEditSpec: { extras: { videoExecution: { requestId: "saved" } } },
    }).label,
    "Recovery required",
  );
  assert.equal(clipProjectStatus({ status: "draft" }).label, "Draft");
});
test("plan badges require real video plan data and distinguish footage from image animation", () => {
  assert.equal(clipModeForPlan(null), null);
  assert.equal(
    clipModeForPlan({ contentType: "Image", theme: "Runway stills" }),
    null,
  );
  assert.equal(
    clipModeForPlan({
      contentType: "Video",
      theme: "Edit your recorded footage",
    }),
    "footage",
  );
  assert.equal(
    clipModeForPlan({ contentType: "Reel", theme: "Animate a still image" }),
    "animate",
  );
  assert.equal(
    clipModeForPlan({ contentType: "Video", theme: "Product teaser reel" }),
    "ai",
  );
});

test("publication status does not invent a ready artifact and active recovery shows processing", () => {
  assert.equal(
    clipProjectStatus({ status: "published", clipExportReady: false }).label,
    "Published",
  );
  assert.equal(
    clipProjectStatus({ status: "published", clipExportReady: true }).label,
    "Ready",
  );
  assert.equal(
    clipProjectStatus({
      status: "generation_failed",
      renderStatus: "queued",
      clipEditSpec: { extras: { videoExecution: { requestId: "retained" } } },
    }).label,
    "Processing",
  );
  assert.equal(
    clipProjectStatus({
      status: "draft",
      renderStatus: "failed",
      clipEditSpec: { extras: { stillExecution: { requestId: "retained" } } },
    }).label,
    "Recovery required",
  );
});
