/** Opt-in foundation for existing editors. Does not change their saved specs or render/export paths. */
import { importLegacyTimeline, restoreLegacyTimeline } from './contracts';
import type { LegacyTimelineOptions } from './contracts';

export const importClipEditorSnapshot=(spec:unknown,context:LegacyTimelineOptions)=>importLegacyTimeline('clip-edit',spec,context);
export const importFootageStorySnapshot=(compose:unknown,context:LegacyTimelineOptions)=>importLegacyTimeline('compose',compose,context);
export const importAnimatedAdSnapshot=(graph:unknown,context:LegacyTimelineOptions)=>importLegacyTimeline('motion-2.0',graph,context);
export const importStaticAdSnapshot=(graph:unknown,context:LegacyTimelineOptions)=>importLegacyTimeline('scene-1.0',graph,context);
export { restoreLegacyTimeline as restoreEditorSnapshot };
