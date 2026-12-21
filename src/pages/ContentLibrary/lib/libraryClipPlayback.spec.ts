import assert from 'node:assert/strict';
import test from 'node:test';
import { attachLibraryClipPlayback, parallelLibraryPreviews } from './libraryClipPlayback';

function harness() {
  const events = new EventTarget();
  let now = 0, nextFrame: FrameRequestCallback | undefined, played = 0, paused = 0;
  const video = Object.assign(events, {
    currentTime: 0, duration: 12, muted: false,
    play: () => { played++; return Promise.resolve(); }, pause: () => { paused++; },
  });
  let ready = 0, completed = 0, unavailable = 0;
  const stop = attachLibraryClipPlayback(video as unknown as HTMLVideoElement, {
    ready: () => ready++, complete: () => completed++, unavailable: () => unavailable++,
  }, { request: callback => { nextFrame = callback; return 1; }, cancel: () => { nextFrame = undefined; }, now: () => now });
  return { video, stop, stats: () => ({ ready, completed, unavailable, played, paused }),
    tick: (time: number, mediaTime: number) => { now = time; video.currentTime = mediaTime; const callback = nextFrame; nextFrame = undefined; callback?.(time); } };
}

test('a slow load does not consume its playback turn; only a decoded playing frame reveals the video', () => {
  const h = harness();
  h.tick(6000, 0); assert.equal(h.stats().completed, 0); assert.equal(h.stats().ready, 0);
  h.video.dispatchEvent(new Event('playing')); assert.equal(h.stats().ready, 1);
  h.tick(7000, 1); h.tick(9000, 2.99); assert.equal(h.stats().completed, 0);
  h.tick(9100, 3); assert.equal(h.stats().completed, 1); assert.equal(h.video.currentTime, 0);
  h.stop();
});

test('buffering keeps the current turn; a permanently stalled clip yields without trapping the gallery', () => {
  const h = harness(); h.tick(1000, 1); h.tick(16000, 1);
  assert.equal(h.stats().unavailable, 0); assert.equal(h.stats().completed, 0);
  h.tick(21000, 1); assert.equal(h.stats().unavailable, 1);
  h.tick(42000, 1); assert.equal(h.stats().unavailable, 1);
  h.stop();
});

test('short clips advance on ended; cleanup fences late playback, errors and animation callbacks', () => {
  const h = harness(); h.video.duration = 1.5;
  h.video.dispatchEvent(new Event('ended')); assert.equal(h.stats().completed, 1);
  h.stop(); const before = h.stats();
  h.video.dispatchEvent(new Event('playing')); h.video.dispatchEvent(new Event('error')); h.tick(50000, 3);
  assert.deepEqual(h.stats(), before);
});

test('autoplay rejection skips once and never sends a reload or retry', async () => {
  let attempts = 0, skipped = 0;
  const video = Object.assign(new EventTarget(), { currentTime: 0, muted: false, pause() {},
    play: () => { attempts++; return Promise.reject(new Error('autoplay blocked')); } });
  const stop = attachLibraryClipPlayback(video as unknown as HTMLVideoElement, {
    ready() {}, complete() {}, unavailable: () => skipped++,
  }, { request: () => 1, cancel() {}, now: () => 0 });
  await Promise.resolve(); assert.equal(attempts, 1); assert.equal(skipped, 1); stop();
});

test('all visible clips are eligible together, with offscreen clips excluded and global pause respected', () => {
  const keys = ['a', 'b', 'c', 'offscreen'];
  const visible = new Set(['a', 'b', 'c']);
  assert.deepEqual([...parallelLibraryPreviews(keys, visible, true)], ['a', 'b', 'c']);
  assert.deepEqual([...parallelLibraryPreviews(keys, visible, false)], []);
  assert.deepEqual([...parallelLibraryPreviews(keys, new Set(['c', 'offscreen']), true)], ['c', 'offscreen']);
});

test('concurrent clips play and loop independently; stopping one does not pause another', () => {
  const a = harness(), b = harness(), c = harness();
  for (const h of [a, b, c]) { assert.equal(h.stats().played, 1); h.video.dispatchEvent(new Event('playing')); }
  a.tick(3000, 3); b.tick(3000, 1.5); c.tick(3000, 2);
  assert.equal(a.stats().completed, 1); assert.equal(b.stats().completed, 0); assert.equal(c.stats().completed, 0);
  a.stop(); assert.equal(b.stats().paused, 0); assert.equal(c.stats().paused, 0);
  b.tick(4500, 3); assert.equal(b.stats().completed, 1);
  b.stop(); c.stop();
});

test('the default clock calls browser frame APIs with their native receiver', () => {
  const originalRequest = globalThis.requestAnimationFrame, originalCancel = globalThis.cancelAnimationFrame;
  let requested = false, cancelled = false;
  globalThis.requestAnimationFrame = function () { assert.ok(this === undefined || this === globalThis); requested = true; return 1; };
  globalThis.cancelAnimationFrame = function () { assert.ok(this === undefined || this === globalThis); cancelled = true; };
  try {
    const video = Object.assign(new EventTarget(), { currentTime: 0, muted: false, pause() {}, play: () => Promise.resolve() });
    const stop = attachLibraryClipPlayback(video as unknown as HTMLVideoElement, { ready() {}, complete() {}, unavailable() {} });
    assert.ok(requested); stop(); assert.ok(cancelled);
  } finally { globalThis.requestAnimationFrame = originalRequest; globalThis.cancelAnimationFrame = originalCancel; }
});
