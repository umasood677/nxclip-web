# Context-aware AI Story Director — local verification

13 December 2026 (Asia/Karachi). State: locally verified; owner UAT and backend activation pending. This is the focused Director-panel workstream, separate from the additive audio timeline and narration intelligence work.

## Implemented

- Retained the existing right panel, widths, stage-specific refinement scopes, quote/authorization handlers, canonical diff computation, Apply/Discard and immutable audit records.
- Replaced the flat objective list with stage-aware Audio, Motion, Performance, Visual and (where supported) Story categories. Existing objective identifiers remain authoritative; unsupported example capabilities were not added. Six Audio objectives appear initially, with remaining actions under More options. Selections persist across categories and are summarized before authorization.
- Contextual narration/audio, motion and visual entry chooses the appropriate category and existing scope. Full-story context shows the treatment, complete duration and shot count instead of selected-shot animation metadata. Opening the panel scrolls its own content rather than moving the workspace.
- Separated user guidance from built-in focus instructions, narration targets and preservation requirements. The actual request builder composes these internally, retains the expected story hash and scope, and does not authorize a paid request. The existing cost-review workflow remains required.
- Grouped related pending changes with expandable full before/after comparisons, readable narration timecodes, available speech estimates and actual saved-media impact. The same canonical changes and stale-proposal guards drive Apply; no second refinement engine was introduced.
- Added a compact latest persisted improvement, expandable meaningful details and collapsed transaction-grouped history. Creator summaries omit UUIDs and raw serialized plans; backend records remain unchanged. A staged response is not presented as successfully applied.
- Kept styling scoped to the Director components: navy/violet surfaces, lavender text, champagne selected objectives and primary action, green persisted status and amber material review requirements. Timeline, Motion Brief and Voice Profile were not redesigned.
- Corrected the shared intent resolver so explicitly combining audio with character performance or motion does not silently become audio-only. Pure narration/vocal-emotion refinement remains audio-only. Exported the shared contract mirror through the repository tool.

## Visual evidence

Actual authenticated Production workspace, same browser window and matching viewport dimensions:

| View | Before | After |
|---|---|---|
| Desktop, 1423 × 810 window | [Before](before-desktop.png) | [After](after-desktop.png) |
| Mobile, 390 × 844 emulated CSS viewport | [Before](before-mobile.png) | [After](after-mobile.png) |

Additional authenticated observations: [cross-category selections](interaction-cross-category-desktop.png), [primary action and compact persisted improvement](after-desktop-history.png), [expanded readable history details](after-desktop-change-details.png).

Verified in the authenticated UI: Motion context; Audio full-story context; correct scope summary; six initial Audio objectives; More/Fewer access; cross-category selection preservation and removal; clean guidance with no generated focus text inserted; primary action visible; compact persisted latest improvement; history collapsed by default. Existing owner guidance was restored without the old automatically inserted objective boilerplate. No cost approval or Apply was clicked.

There was no suitable unapplied owner proposal to inspect without creating one. The [supplemental pending-review screenshot](pending-review-fixture.png) renders the actual new review component at 340px using a clearly labelled provider-free fixture ([HTML](pending-review-fixture.html)). It verifies full wording, readable previous/proposed timing and available speech estimates. It is not evidence of a new provider response or owner-story Apply. The actual authenticated component was inspected on desktop and mobile; other stage integrations share these components and have request/render coverage, but were not all independently exercised in the browser.

## Focused regression verification

- Frontend: **20 passed, 0 failed** across `directorCreative.spec.tsx`, `DirectionDirector.spec.tsx`, `DirectorChangeReview.spec.tsx`, `directorGuidance.spec.ts` and `storyDirectorReview.spec.ts`.
- Shared refinement policy: **11 passed, 0 failed**, including explicit audio + performance/motion and pure vocal-emotion preservation cases.
- Full frontend TypeScript check and focused ESLint passed. Both repository `git diff --check` checks passed (existing line-ending notices only).
- Provider-free actual request construction verifies expected hash, shot/scene/full-story targeting, internal guidance, preservation instructions, clean user text and absence of paid authorization. Existing selective Apply and stale/partially applied proposal regressions passed.
- Read-only local database snapshots before and after UI verification matched exactly for all **five** project artifacts: versions, content hashes and media counts. No owner story, generated visual, animation or saved voice was changed.

Test receipts: frontend `.tmp/director-panel-tests-final.log`, `.tmp/director-panel-types-final-2.log`, `.tmp/director-panel-lint-final.log`; backend `.tmp/director-focus-contract-tests.log`, `.tmp/director-owner-before.json`, `.tmp/director-owner-after.json`.

## Activation and remaining limits

The frontend development server has loaded the UI. Content and provider AI require a freshly prepared build/restart to load the shared intent mapping (and the preceding compact quote-context fix). No schema migration is needed for this panel change. No paid provider request, automatic retry, owner mutation, GCP deployment, Stage 5 work, commit or push was performed for this directive.

Earlier controlled startup preflight could not verify executable/command metadata for the existing provider AI process. That ownership guard was not bypassed and no process was force-stopped. Run the following from the owner's original PowerShell session, sequentially, stopping on any failure:

```powershell
Set-Location 'D:\NxClip'
$env:NXCLIP_STORY_DIRECTOR_LOCAL_APPROVED='true'
$env:NXCLIP_STORY_DIRECTOR_PLANNING_APPROVED='true'
$env:NXCLIP_STORY_DIRECTOR_PRODUCTION_APPROVED='true'
$env:NX_SOCKET_DIR = Join-Path $env:TEMP 'nxclip-nx'
New-Item -ItemType Directory -Force -Path $env:NX_SOCKET_DIR | Out-Null

.\tools\ad-studio-local.ps1 -Action Prepare -Profile ProviderUat -Service all -OwnerApproved -AcceptSafetyFallback
.\tools\ad-studio-local.ps1 -Action Verify -Profile ProviderUat -Service all
.\tools\ad-studio-local.ps1 -Action Preflight -Profile ProviderUat -Service all -OwnerApproved -AcceptSafetyFallback
.\tools\ad-studio-local.ps1 -Action Restart -Profile ProviderUat -Service all -OwnerApproved -AcceptSafetyFallback
.\tools\ad-studio-local.ps1 -Action Status -Profile ProviderUat -Service all
```

For this profile, `all` selects Content (5102) and provider AI (5114). Do not bypass a failed preflight. Owner UAT of live cost authorization, new provider responses and persisted Apply remains separate from the provider-free verification above.
