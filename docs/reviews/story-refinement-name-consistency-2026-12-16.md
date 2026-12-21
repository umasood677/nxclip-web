# Neon Reflections: refinement application and name consistency

Read-only investigation on 16 December 2026. No provider requests, saved-story writes, database migrations, GCP changes or service restarts were performed.

## Confirmed saved state

Story `a040cb45-e66f-4f57-8dea-f02f697f0b11`; retained completed refinement `4ae7c981-174f-5aa3-87ec-a84c29e8dd65`.

The current character display name is ZOE. ELARA remains its immutable identity key and must remain unchanged in character bindings and references.

An offline replay found the exact retained proposal base by fingerprint, applied all 76 reviewed changes, and compared the resulting effective production properties with the current saved Master Story. They match exactly. No review changes remained. The proposal includes six scene audio-plan changes, but only one scene narrative-intent change. Full-story scope considers the whole story; it does not require rewriting every field. Explicit cut transitions in the proposed document and omitted zero-length cuts in the persisted timeline are equivalent.

The naming issue is real: review headings exposed the identity key, and eight written descriptions reintroduced Elara: seven shot visual descriptions and one visual continuity restriction.

## Implemented correction

- Character performance headings resolve the current display name rather than exposing identity keys.
- Narrative refinement context explicitly distinguishes current names from immutable IDs and historical creative input.
- Shared narrative-refinement normalization preserves current names in authored prose. Original input, protected exact copy, IDs, references, media and historical journals remain protected.
- Pure audio refinement preserves its protected visual contract.
- Retained narrative proposals receive the same normalization before review, without contacting a provider.
- Free reviewed name-consistency repair supports already saved stale prose. Real name changes record their historical alias for future refinements, including opaque character IDs.
- Save navigates to the persisted story identity and clears the browser-only compose flag, so reopening uses the canonical saved document.

## Owner verification

Activate Provider AI and Content Service using the commands below; refresh the frontend. Reopen the story from My Stories. In the Master Story Director panel expand **Change character name**, choose ZOE, click **Review name consistency**, review the eight descriptions, click **Apply name consistency**, then **Save**. This is a local reviewed text correction with no AI charge. Reopen the story and confirm the corrected descriptions remain. No need to repeat the paid refinement.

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

Gateway and unrelated services need no restart for this change. Frontend development server should reload the source changes; refresh the page after activation.

## Provider-free validation

- Exact retained response replay: all 76 changes present in saved effective properties.
- Normalized retained response replay: every reviewed row applies, none remain; eight old-name descriptions corrected.
- Saved-story consistency repair replay: eight corrections, original references, timeline frames and assets preserved.
- Shared character-name and refinement-policy regressions: 18 passed.
- Frontend review, name correction, and Apply regressions: 20 passed.
- Frontend TypeScript, Content Service TypeScript, current-source AI Service TypeScript, scoped frontend lint and contract export parity passed.
- AI Service mocked-provider suite: 58 existing cases passed; new name-authority case validated separately.

The AI Service production tsconfig initially referenced old prebuilt contract declarations. A separate source-mapped check passed without replacing runtime artifacts; Prepare rebuilds these declarations as part of activation.

Authenticated runtime UAT and the final owner-approved Save/reopening are pending. The saved story was inspected but not modified by verification tools.
