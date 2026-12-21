# Image to Story: repeated Review Story navigation and premature production reads

2026-12-16

Review Story now explicitly changes the workflow URL to `step=story`. Both the floating ready notice and footer action use the same navigation handler. Returning from Story to Creative Input and reviewing again preserves the existing story and creation mode.

Newly generated Master Stories are initially browser-held drafts. Production reads first resolve the persisted Master Story on the backend, so sending a draft ID to `/production` correctly returned 404. Story completion and the story-version selector previously made independent reads for this unsaved ID. They now use a shared reader gated by persisted Master Story state. Concurrent reads share one request, keyed by owner and story, and are evicted after settling; saved directions and media are not overwritten or permanently cached. A saved Master Story without a production workspace remains a normal empty result.

The direction-view warning is cleared on story/state changes. Genuine load failures retain a compact shared warning: small icon, 12px application font, regular weight and natural wrapping. The notice component loads its own stylesheet so route import order cannot leave its text unstyled; its text inherits the compact notice typography instead of a general paragraph size.

Provider-free verification covers repeated Creative Input → Story routing, preserved URL context, unsaved-story read suppression, saved empty contexts, shared concurrent requests, error recovery, owner isolation and preservation of returned direction documents. Existing composer regression checks are included. No saved story, artwork, animation or provider request was modified.

Owner UAT: refresh the frontend, open the existing generated story, choose Review Story, return to Creative Input, and repeat using both ready actions. Confirm the Story step opens each time and no production GET is sent for the unsaved draft. After saving normally, an empty production result is expected until directions exist. Confirm genuine warnings use compact text. No backend activation is needed for these frontend changes.

Authenticated live visual UAT remains pending because browser access is unavailable in this chat.
