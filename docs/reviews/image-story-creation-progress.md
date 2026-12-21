# Image to Story creation progress and status observation

2026-12-16

The composer now displays a sticky, compact progress notice above its artwork/editor. It shows the current execution phase while creating, and a ready state with a Review Story action after completion. Existing footer feedback remains available. No generation percentage is invented.

The previous auxiliary observer polled every two seconds and ignored all failures. It had no terminal-status detection, no throttle cooldown and no component-unmount cleanup. A 429 from this read means status observation was throttled; it does not invalidate an already returned story.

Observation now uses a shared request-keyed scheduler, one in-flight read at a time, five seconds between successful reads, a 60-second cooldown after 429, bounded exponential cooldown after transient failures, hidden-page pause and a finite observation lifetime. Completion, failure, review-required outcomes and unmounting cancel scheduled/in-flight reads. Observation still sends only `observeOnly: true`; it cannot submit, retry or financially authorize generation. Both initial creation and direction refinement use this observer.

Verification: eleven focused tests passed for progress/ready placement, existing composer behavior, terminal cleanup, throttling, transient failures, shared subscriptions, cancellation and hidden-page behavior. Scoped lint, whitespace checks and the full frontend TypeScript check passed.

Activation: frontend refresh only. No backend restart, provider request, saved-story change or rate-limit exemption is required. Authenticated desktop/mobile visual UAT remains an owner check because local browser access is unavailable in this chat. During an already authorized creation, scroll through settings and verify the top progress notice remains visible, then changes to Review Story. Do not create a paid story merely to test the UI.
