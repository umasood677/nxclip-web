import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryAudioScope} from '@/lib/storyCore/contracts/audio-hierarchy';
/** Rank already eligible assets against approved Director guidance; never calls AI or generates music. */
export function storyAudioRecommendations(direction:MasterStoryDraft,scope:StoryAudioScope,role:string,items:Array<{id:string;title:string}>){
 const scenes=direction.scenes.filter(scene=>scope.kind==='story'||scope.kind==='scene'&&scope.id===scene.id||direction.shots.some(shot=>shot.sceneId===scene.id&&(scope.kind==='shots'?scope.shotIds.includes(shot.id):scope.kind==='shot'&&scope.id===shot.id)));
 const shots=direction.shots.filter(shot=>scope.kind==='story'||(scope.kind==='shots'?scope.shotIds.includes(shot.id):scope.kind==='shot'?shot.id===scope.id:shot.sceneId===scope.id));
 const guidance=role==='effects'?shots.flatMap(shot=>[...shot.soundCues,shot.audioTransitionGuidance]).join(' '):
   scenes.map(scene=>role==='music'?scene.audioPlan?.musicDirection:scene.audioPlan?.environmentDirection).join(' ').trim()||
   (role==='music'?direction.audioPlan?.musicDirection:direction.audioPlan?.soundDesign)||'';
 const common=new Set('with from that this sound music effects background during under over into scene shot story audio'.split(' '));
 const terms=new Set((guidance.toLowerCase().match(/[a-z]{4,}/g)??[]).filter(term=>!common.has(term)));
 return items.map(item=>{
   const words=new Set(item.title.toLowerCase().match(/[a-z]{4,}/g)??[]);
   return {id:item.id,score:[...words].filter(word=>terms.has(word)).length};
 }).filter(item=>item.score>0).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,3).map(item=>item.id);
}
