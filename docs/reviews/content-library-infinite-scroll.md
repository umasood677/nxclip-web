# Content Library automatic scroll loading

Replaced Load more and Earlier items with viewport-triggered pagination in grid, list, collections and audio views. A marker starts the next request about180px before the end. Scrolling back to the top of a retained window automatically restores earlier pages.

The existing24-item server pages and four-page/96-item rendering window remain bounded. The visible content identity and pixel offset are captured before paging and restored in the actual scroll container after prepend/eviction, preventing a jump when old DOM rows leave memory. Filters/layout changes discard old anchors. Requests are fenced to the active query and serialized; reaching the end or encountering an error stops automatic loading. Modal dialogs pause new scroll-triggered requests. Small loading indicators replace normal pagination buttons.

Existing error Retry remains an explicit recovery action. No backend, schema, media-generation or thumbnail changes are needed.

Verification includes page-boundary/error/in-flight gates, nested-scroll-container anchor restoration in both directions, bounded page/cursor behavior and upload-preview patching. Browser UAT remains owner-run:scroll through more than96 assets, return upward, switch grid/list and filters, and confirm an end-of-results state. Test audio and collection views as well.

Load the updated frontend code once. No backend restart is required.
