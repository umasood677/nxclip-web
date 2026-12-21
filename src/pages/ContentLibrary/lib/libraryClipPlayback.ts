/** Each visible clip loops its first three seconds independently of other clips. */
export function attachLibraryClipPlayback(
  video: HTMLVideoElement,
  callbacks: { ready: () => void; complete: () => void; unavailable: () => void },
  clock = { request: (callback: FrameRequestCallback) => requestAnimationFrame(callback), cancel: (id: number) => cancelAnimationFrame(id), now: () => performance.now() },
) {
  let disposed = false, finished = false, frame = 0;
  let lastTime = video.currentTime, lastProgress = clock.now();
  const unavailable = () => {
    if (disposed || finished) return;
    finished = true; video.pause(); callbacks.unavailable();
  };
  const complete = () => {
    if (disposed || finished) return;
    // Loop locally; completion never switches another tile.
    video.currentTime = 0; lastTime = 0; lastProgress = clock.now();
    callbacks.complete();
    void video.play().catch(unavailable);
  };
  const tick = () => {
    if (disposed || finished) return;
    if (video.currentTime !== lastTime) { lastTime = video.currentTime; lastProgress = clock.now(); }
    if (video.currentTime >= Math.min(3, video.duration || 3)) complete();
    else if (clock.now() - lastProgress >= 20000) unavailable();
    if (!disposed && !finished) frame = clock.request(tick);
  };
  const playing = () => { if (!disposed && !finished) callbacks.ready(); };
  video.addEventListener('playing', playing);
  video.addEventListener('ended', complete);
  video.addEventListener('error', unavailable);
  video.muted = true;
  video.currentTime = 0;
  void video.play().catch(unavailable);
  frame = clock.request(tick);
  return () => {
    disposed = true; clock.cancel(frame); video.pause();
    video.removeEventListener('playing', playing);
    video.removeEventListener('ended', complete);
    video.removeEventListener('error', unavailable);
  };
}

export function parallelLibraryPreviews(keys: string[], visible: ReadonlySet<string>, allowed: boolean): Set<string> {
  return new Set(allowed ? keys.filter(key => visible.has(key)) : []);
}
