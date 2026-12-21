# Story refinement recovery, progress and name-only correction

2026-12-16

## Observed failure

The existing local Provider AI log records the failed refinement for story `a040cb45-e66f-4f57-8dea-f02f697f0b11`, request `fe85169c-5915-4e93-a291-1afb80103581`, job `3c216c77-681c-5152-878f-2a9886cc80d2`.

- Vertex Gemini 2.5 Flash returned `MAX_TOKENS` / `OUTPUT_LIMIT`.
- Input: 22,751 tokens; output: 9,092; billable output including thinking: 11,983.
- Output allowance: 12,000. The log recorded cost is $0.036783.
- The failed request was retained, with `automaticRetry: false`.

These are diagnostics from the owner's existing attempt. No new paid call was made during this work.

## Changes

The Master Story Director now shows animated feedback while quoting, executing and checking retained requests. The primary action displays the active phase. Errors retain the server's actionable message in the compact notice style, rather than a generic unavailable message elsewhere on the page. A consumed authorization is removed before execution so a failed attempt cannot reuse its old quote.

Execute failures perform one read-only status check. Known terminal outcomes release the unresolved-request block; uncertain outcomes remain protected and expose **Check saved request**. This does not authorize another provider call. Recovered proposals are reviewable only against their original story hash. New AI attempts require a fresh quote and explicit cost approval.

An exact name-only instruction such as `Please change the name of woman from Elara to "ZOE". Rest of the story is fine.` is recognized in Full Master Story scope, with no extra objectives beyond Improve storytelling. The action becomes **Review name change**, showing the old and new name without an AI charge. Apply changes only the draft; Save remains explicit. Character IDs, reference snapshots, original creative input, media bindings, frame timing, timeline item IDs, transitions and keyframes remain intact. Authored name mentions update at whole-name boundaries. Ambiguous names, conflicting existing names, stale drafts and broader creative requests do not qualify for this shortcut.

Full-story non-audio provider refinements now use a 24,000-token response allowance and a bounded 2,048-token thinking budget on Gemini 2.5. Audio compact contracts retain their existing allowances. The quote binds the changed policy; an old authorization is rejected before any provider call. This increases available response capacity but is not a guarantee that every possible story fits; provider-backed acceptance remains pending.

## Verification and limits

Provider-free AI Service suite: 57 tests passed. Frontend focused suite: 20 tests passed; the tightened rename/timeline preservation checks were rerun and passed. Scoped frontend lint, AI Service TypeScript and the final full frontend TypeScript check passed.

No saved story, production asset, migration or deployment was changed. Authenticated visual UAT and a fresh paid generic refinement were not performed.

## Activation and owner UAT

The UI fixes and name-only correction require a frontend refresh. To activate the general provider response-budget change, prepare and restart **Provider AI only** in the owning Windows PowerShell session:

```powershell
Set-Location 'D:\NxClip'
$env:NXCLIP_STORY_DIRECTOR_LOCAL_APPROVED='true'
$env:NXCLIP_STORY_DIRECTOR_PLANNING_APPROVED='true'
$env:NXCLIP_STORY_DIRECTOR_PRODUCTION_APPROVED='true'
$env:NX_SOCKET_DIR='D:\NxClip\.tmp\nx'
New-Item -ItemType Directory -Force -Path $env:NX_SOCKET_DIR | Out-Null
foreach ($refinementStage in @('Prepare','Verify','Preflight','Restart')) {
  .\tools\ad-studio-local.ps1 -Action $refinementStage -Profile ProviderUat -Service providerAi -OwnerApproved -AcceptSafetyFallback
  if ($LASTEXITCODE -ne 0) { throw "Provider AI $refinementStage failed. Stop here." }
}
.\tools\ad-studio-local.ps1 -Action Status -Profile ProviderUat -Service providerAi
```

Content Service and Gateway need no restart for this change. Restarting Provider AI does not financially authorize another attempt.

For the current name change: reopen the existing story, choose Full Master Story and enter the exact name-only instruction. Select **Review name change**, verify Elara → ZOE, Apply, inspect the story and Save when satisfied. No AI quote is necessary for this path. For further AI refinement, check any retained request first, then explicitly review a fresh estimate. Confirm that progress is visible in the Director panel and that a failure restores usable controls without retrying the old request.

## Discoverability and inspector spacing follow-up

The Master Story Director now includes an explicit **Change character name — No AI charge** control above Creative focus. Expand it, choose the actual character, enter the new name and select Review name change. This does not depend on a particular prompt or selected creative objective. The inspector content now has a consistent 12px horizontal inset with top/bottom spacing, including the scope, name form, creative guidance and review panels. The owner-provided screenshot confirms the new control is visible; final spacing remains an owner visual check.
