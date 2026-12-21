# Image to Story references gallery — implementation and owner UAT

Date: 2026-12-16. Implementation and provider-free verification completed; authenticated visual acceptance remains pending.

## Changes

- The Image to Story composer uses an inline reference gallery with the existing Content Library studio taxonomy, collection browsing, server search, direction/purpose filters, pagination and infinite scrolling.
- My Uploads is the default. Cross-studio search is explicit. Story and campaign collections have breadcrumbs; opening a story provides creative-direction and artwork-purpose filters.
- Selected references come from the existing canonical composer input. Browsing, filtering, paging and closing the gallery do not clear attachments. Existing primary image, character purpose and attachment limits remain in force.
- Preview and Add/Remove are separate controls. Adding resolves the exact existing owner-authorized source snapshot before changing composer input.
- Native-proportion artwork uses authenticated thumbnails, a bounded scroll viewport and up to three visible muted clip previews. Pause, reduced motion, hidden tabs, failed media and unmounting release preview activity.
- Attached composer images now use a fixed preview area with centered `object-fit: contain`; portraits and landscapes remain fully visible rather than being cropped at the top. Filename tooltips use the owned original upload filename when available.

## Reused components and APIs

Existing `/content/library` API, studio classification, `useContentLibrary`, infinite-scroll/windowing utilities, justified layout, authenticated images, clip playback and visibility utilities. Existing Story Director `sourcePage` resolves selected canonical references. Added reference-only query options and optional display metadata; ordinary library queries retain their defaults.

Only Image to Story mounts the new gallery. Other feature reference galleries retain their existing rendering and source-selection paths. Shared additions are optional. No provider contract, migration or GCP deployment was introduced.

## Compatibility limitation

The existing Image to Story execution contract accepts JPEG/PNG images up to 8 MB and rejects clips as planning inputs. Clips remain browsable and previewable, labeled **Preview only**. Existing attached references are retained and removable. Native ad assets without a compatible canonical reference route are not converted. No paid request was made to work around these restrictions.

## Verification

- Frontend regression selection: 37 tests passed, including gallery selection, composer behavior, other input modes, clip playback and card metadata.
- Backend verification: 54 tests passed across library and existing Story Director controller suites. The updated three library suites were subsequently rerun: 25 passed.
- Frontend and Content Service TypeScript checks passed; scoped frontend lint passed. The broad existing API client has pre-existing lint warnings.
- Seventeen source-query checks executed against the development database inside a read-only transaction, including uploads, cross-studio search, filename/project and character/location search, collections, directions, artwork purposes and canonical foundation subject labels. No saved records or media were changed.

## Local activation

Restart **Content Service** for the optional reference filters and metadata. No Provider AI restart is required for this gallery task. The running frontend development server should apply source changes; reload the page after Content activation.

Run in the owning Windows PowerShell session:

```powershell
Set-Location 'D:\NxClip'
$env:NXCLIP_STORY_DIRECTOR_LOCAL_APPROVED='true'
$env:NXCLIP_STORY_DIRECTOR_PLANNING_APPROVED='true'
$env:NXCLIP_STORY_DIRECTOR_PRODUCTION_APPROVED='true'
$env:NX_SOCKET_DIR='D:\NxClip\.tmp\nx'
New-Item -ItemType Directory -Force -Path $env:NX_SOCKET_DIR | Out-Null
foreach ($referenceStage in @('Prepare','Verify','Preflight','Restart')) {
  .\tools\ad-studio-local.ps1 -Action $referenceStage -Profile ProviderUat -Service content -OwnerApproved -AcceptSafetyFallback
  if ($LASTEXITCODE -ne 0) { throw "Content $referenceStage failed. Stop here." }
}
.\tools\ad-studio-local.ps1 -Action Status -Profile ProviderUat -Service content
```

## Owner UAT and visual acceptance

At desktop, tablet and mobile widths, open Image to Story and check:

1. Attach mixed portrait/landscape images. Confirm their full composition is visible, primary image and roles persist, and the existing three-image limit remains.
2. Open References; confirm default My Uploads, category navigation and story/campaign breadcrumbs. Search filenames, story names and character names; try explicit cross-studio search.
3. Add/remove images, change categories, scroll through pages and close/reopen References. Confirm Selected count and original attachments persist.
4. Open a story collection; filter creative directions and artwork purposes. Preview an image separately from adding it. Confirm clips say Preview only.
5. Check muted three-second previews, pause, scrolling and layout wrapping. Upload an image and confirm refreshed upload results without losing existing selections.
6. Capture default uploads, Story category, collection browsing, search, Selected, mixed proportions and the open composer at all three widths.

The provided screenshot is retained at `.tmp/image-story-references/owner-provided-before-thumbnails.png` as the owner-provided baseline. No agent-captured before/after screenshots are available: the browser tool returned “Local browser access is unavailable for this chat.” TypeScript and component tests do not constitute visual acceptance. This acceptance step remains open.
