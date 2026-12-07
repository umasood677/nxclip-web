import type {contentApi} from '@/services/apiClient';
type Story=Awaited<ReturnType<typeof contentApi.storyDirector.list>>[number];

/** Artwork associations are keyed by asset identity, never the rotating position. */
export function savedArtworkLabel(story:Pick<Story,'artwork_previews'>,contentId:string):string{
 const names=(story.artwork_previews??[]).filter(value=>value.contentId===contentId).map(value=>[value.directionTitle?.trim(),value.kind==='shot'?value.shotTitle?.trim():undefined].filter(Boolean).join(' · ')).filter(Boolean);
 return [...new Set(names)].join(' / ')||'Saved artwork';
}
