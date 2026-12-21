# Combined Story and Sound refinement

2026-12-16

## Retained result

Read-only inspection of the existing local request found completed job `3f11760b-5754-54fd-a2e7-87e3500b7c43` for `Neon Reflections`. Its canonical outcome was **unchanged**. Its selected policy admitted only audio, although the guidance explicitly requested improved storytelling and narration/dialogue together. The AI explanation described audio refinements, but the compiled result contained no applicable changes. This was not an Apply failure.

The completed response and story were not modified. No paid request or automatic retry was made during this investigation.

## Corrections

- Explicit storytelling plus spoken-audio instructions retain both narrative and audio permissions. They use the full story response contract instead of being forced into the compact audio-only contract.
- Scope phrases such as “narration for the complete story” still use compact audio refinement; narrative continuity within a narration request is not mistaken for permission to rewrite the story.
- Negative instructions such as “Do not add narration or dialogue” no longer select the audio-only route.
- Story-only refinement preserves the sound plan. Mixed storytelling/narration refinement preserves existing score, environmental ambience, effects and unrelated speech unless those domains are explicitly requested. Voice identities are retained when omitted from the proposed voice list.
- Explicitly preserved scene/shot durations keep their frame timings. No change to generated media or saved production assets is introduced by this routing update.
- The existing review engine supports applying story and sound rows together, or applying a story row while leaving the sound plan untouched.
- An empty creative diff now says **No changes proposed**, rather than “0 related changes” or “Sound plan only.” The saved AI explanation is expandable, and no empty Apply action is offered. A completed review with all changes applied has a separate state.

## Verification

The retained instruction was replayed through the current source policy and schema selection without a provider call. It now admits narrative and audio together, uses the full story contract and locks visual timing.

Verification includes the current-source mocked Provider AI suite, shared routing/audio scope tests, frontend review/Apply tests, TypeScript checks for frontend, AI Service and Content Service, lint and generated-contract parity. Results are summarized in the delivery message. These are provider-free checks; paid end-to-end UAT and live visual verification remain pending.

The test runner was isolated to the current canonical TypeScript contracts because the workspace package entry resolved older compiled JavaScript. Active service artifacts were not overwritten while testing.

## Local activation

Refresh the frontend. Prepare and activate **Provider AI and Content Service** so both use the current shared policy. Gateway and unrelated services need no restart.

Run in the owning Windows PowerShell session:

```powershell
Set-Location 'D:\NxClip'
$env:NXCLIP_STORY_DIRECTOR_LOCAL_APPROVED='true'
$env:NXCLIP_STORY_DIRECTOR_PLANNING_APPROVED='true'
$env:NXCLIP_STORY_DIRECTOR_PRODUCTION_APPROVED='true'
$env:NX_SOCKET_DIR='D:\NxClip\.tmp\nx'
New-Item -ItemType Directory -Force -Path $env:NX_SOCKET_DIR | Out-Null
foreach ($storyService in @('providerAi','content')) {
  foreach ($storyStage in @('Prepare','Verify','Preflight','Restart')) {
    .\tools\ad-studio-local.ps1 -Action $storyStage -Profile ProviderUat -Service $storyService -OwnerApproved -AcceptSafetyFallback
    if ($LASTEXITCODE -ne 0) { throw "$storyService $storyStage failed. Stop here." }
  }
  .\tools\ad-studio-local.ps1 -Action Status -Profile ProviderUat -Service $storyService
}
```

The old response contains no missing story improvements to recover. Close that unchanged review. Any subsequent provider execution requires a fresh quote and explicit cost authorization. Activation alone does not authorize paid execution.

During owner UAT, compare scene intentions and audio rows, Apply a story-only row and confirm narration/music are unchanged, then Apply the reviewed sound rows. Save and reopen to verify both. Do not generate voices or animations merely to test refinement; those remain separate authorizations.
