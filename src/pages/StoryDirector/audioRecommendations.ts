import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryAudioScope} from '@/lib/storyCore/contracts/audio-hierarchy';
/** Rank already eligible assets against approved Director guidance; never calls AI or generates music. */
export function storyAudioRecommendations(direction:MasterStoryDraft,scope:StoryAudioScope,role:string,items:Array<{id:string;title:string}>){
 const scenes=direction.scenes.filter(scene=>scope.kind==='story'||scope.kind==='scene'&&scope.id===scene.id||direction.shots.some(shot=>shot.sceneId===scene.id&&(scope.kind==='shots'?scope.shotIds.includes(shot.id):scope.kind==='shot'&&scope.id===shot.id)));
 const guidance=[role==='music'?direction.audioPlan?.musicDirection:direction.audioPlan?.soundDesign,...scenes.map(scene=>role==='music'?scene.audioPlan?.musicDirection:scene.audioPlan?.environmentDirection)].join(' ').toLowerCase();
 const terms=[...new Set(guidance.match(/[a-z]{4,}/g)??[])];
 return items.map(item=>({id:item.id,score:terms.reduce((sum,term)=>sum+(item.title.toLowerCase().includes(term.slice(0,Math.min(7,term.length)))?1:0),0)})).filter(item=>item.score>0).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,3).map(item=>item.id);
}
