# Smooth Content Library clip previews

The gallery previously mounted a cold video every five wall-clock seconds and allowed hover to override the active clip. Its shared video loading shimmer covered the existing poster. In addition, justified row reflow could replace cards without registering their replacement nodes with the visibility observer, excluding some visible clips from rotation.

The library now plays every visible clip simultaneously, muted and without hover overrides. Each clip independently loops its first three seconds (or its entire duration when shorter). There is no sequential queue or prebuffered successor; only visible clip players are mounted. Saved thumbnails remain mounted underneath a transparent video layer until a decoded frame plays; neither loading nor a failed video introduces the old gray video placeholder. No video dimensions are reported back to the gallery, so preview activation cannot rearrange card geometry. The image-motion behavior and existing actions/metadata remain intact.

The visibility registry follows cards added or removed during justified row reflow and paged scrolling. It ignores late observations from removed nodes. Autoplay failures and stalled media fall back to the saved thumbnail without reloading or retrying the asset, and do not interrupt other tiles; playback, buffering and readiness are distinct. Pause previews, reduced-motion preferences, hidden tabs, selection, audio playback and detail inspection retain their existing gates. Original videos are not preloaded for the whole library.

Verification:

- Twelve focused tests passed: poster retention, inactive-player bounds, native image previews, slow media startup, buffering/stall handling, short-clip completion, autoplay rejection, teardown fencing, native browser clock binding, parallel eligibility, independent concurrent playback and replacement-node visibility.
- Parallel-playback scoped ESLint and full frontend TypeScript verification passed.
- Before the parallel-playback change, a brief authenticated local check observed decoded, muted video playback at desktop width, including a later-row hamster clip after automatic rotation. Active and prebuffered players retained loaded posters, with the prebuffered layer transparent. Pause previews removed all original video players while fourteen loaded posters remained. Playback was re-enabled and the viewport override reset. No runtime error remained after the browser clock binding correction.
- No provider calls, uploads, asset changes, database writes or service restarts were performed.

Activation: frontend hot reload/reload only. No backend restart, migration or thumbnail regeneration is needed for this fix. Owner UAT for parallel playback: leave the pointer outside cards and confirm all visible clips animate together, independently loop after three seconds, and stop when offscreen. Scroll to older rows and pause/resume previews. Live UAT was left to the owner for this follow-up, as requested to limit desktop access. During a slow video load, the saved thumbnail should stay visible with the play icon.
