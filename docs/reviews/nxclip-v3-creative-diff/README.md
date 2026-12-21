# Latest improvement — semantic creative comparisons

13 December 2026 (Asia/Karachi). Targeted local presentation correction; no new refinement, backend contract, revision store or provider request.

## Result

Expanded details now show only changed creative properties, grouped under small icon-led headings. Spoken wording is italic; Previous and Refined/Proposed values appear together. Timing uses canonical timeline ranges; emotion and voice treatment have separate sections. Unchanged fields, empty/unspecified properties and internal identifiers are omitted.

The shared `CreativeDiffDetails` component renders pending proposals, latest applied improvements and expanded historical improvements. The existing canonical `directorChanges`, Apply/Discard, stale checks, approval state and audit store are unchanged. The presentation adapter reads existing immutable text journals as well as structured proposal values. It matches narration and voices by identity internally, deduplicates related scene/shot narration migrations, and presents unknown settings through safe concise comparisons rather than raw objects.

The current Silent Confession latest transaction has three underlying audit changes: scene narration wording plus cleanup of duplicate shot narration/timing. The semantic view correctly shows **one** wording comparison: “A final farewell. A long-overdue peace.” → “Finally, peace.” The speaking window and voice attributes did not change. They are not presented as additional creative improvements. The existing accepted summary card and its audit-change count are preserved.

At the end of the latest expanded details, the current workspace provides actual affected visual/animation counts and any voice-review requirement. These are explicitly labelled **Current production state**. Historical asset preservation or regeneration is not inferred from incomplete audit data. No generic “preserved” or “no further action” claim is hardcoded.

## Visual verification

Actual authenticated The Silent Confession Production workspace, existing 340px Director panel:

| View | Before | After |
|---|---|---|
| Desktop, 1423 × 810 window | [Before](before-desktop.png) | [After](after-desktop.png) |
| Mobile, 390 × 844 emulated CSS viewport | [Before](before-mobile.png) | [After](after-mobile.png) |

[Expanded historical wording and canonical timing](after-history-timing.png) confirms that the same component renders saved history. The accepted Director controls, panel dimensions, surrounding timeline and inspector were preserved. History was restored to collapsed after inspection. Screenshots include browser chrome; the mobile viewport is shown at Fit to window.

## Verification

- **22 tests passed, 0 failed** across `creativeDiff.spec.tsx`, `directorCreative.spec.tsx`, `DirectorChangeReview.spec.tsx` and `storyDirectorReview.spec.ts`.
- Cases cover changed nested properties; omitted unchanged language/voice attributes; speaker alignment after array reordering; canonical timing; separated emotional delivery; legacy scene/shot deduplication; dialogue removal; safe unknown settings; evidence-based impact; unchanged selective/stale Apply behavior.
- Read-only replay of **all ten** current Silent Confession history groups passed. The latest group produces one semantic comparison; history includes narration, timing, emotion and voice treatment without internal UUIDs or raw frame-property labels.
- TypeScript, focused ESLint and `git diff --check` passed.
- Five project artifact versions, content hashes and visual/animation/voice counts matched exactly before and after verification.

Local receipts: `.tmp/creative-diff-tests.log`, `.tmp/creative-diff-types-final.log`, `.tmp/creative-diff-lint-final.log`, `.tmp/creative-diff-history-replay.json`; backend read-only snapshots `.tmp/creative-diff-before.json` and `.tmp/creative-diff-after.json`.

No existing story or media was edited; no Apply, cost approval, paid generation, automatic retry, deployment or backend restart was performed. Pending review uses the same semantic component under provider-free render tests; a new live proposal was not purchased solely for visual verification. Existing audit journals are flattened text and do not contain historical media execution receipts; the UI therefore limits asset statements to available current evidence.

This correction is loaded by frontend development hot reload. **No backend service restart or database migration is required for this presentation-only change.** Any previously documented backend activation work remains separate.
