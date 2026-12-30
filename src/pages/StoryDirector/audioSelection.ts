import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryAudioScope} from '@/lib/storyCore/contracts/audio-hierarchy';

/** Scene and shot checkboxes edit the same timeline-ordered placement. */
export function audioSelection(doc:MasterStoryDraft, fallback:StoryAudioScope, selected?:string[]){
  const items=[...doc.timeline.tracks[0].items].sort((a,b)=>a.startFrame-b.startFrame);
  const ids=items.map(item=>item.binding.shot.id);
  const defaults=items.filter(({binding})=>{
    switch(fallback.kind){
      case 'story': return fallback.id===doc.id;
      case 'scene': return binding.sceneId===fallback.id;
      case 'shot': return binding.shot.id===fallback.id;
      case 'shots': return fallback.shotIds.includes(binding.shot.id);
    }
  }).map(item=>item.binding.shot.id);
  const shotIds=selected===undefined?defaults:ids.filter(id=>selected.includes(id));
  const isDefault=shotIds.length===defaults.length&&shotIds.every((id,index)=>defaults[index]===id);
  const scenes=doc.scenes.map(scene=>{
    const shots=items.filter(item=>item.binding.sceneId===scene.id).map(item=>item.binding.shot.id);
    const count=shots.filter(id=>shotIds.includes(id)).length;
    return {id:scene.id,title:scene.title,shots,checked:count===shots.length,partial:count>0&&count<shots.length};
  }).filter(scene=>scene.shots.length);
  const complete=scenes.filter(scene=>scene.checked);
  const scope:StoryAudioScope=shotIds.length&&!isDefault?{kind:'shots',id:'selected:'+shotIds.join(','),shotIds}:fallback;
  const summary=!shotIds.length?'No selection':isDefault&&fallback.kind==='story'?'Full Story':
    isDefault&&fallback.kind==='shot'?'1 shot':complete.length&&!scenes.some(scene=>scene.partial)
    ?complete.length+(complete.length===1?' scene':' scenes')
    :shotIds.length+(shotIds.length===1?' shot':' shots');
  return {scenes,shotIds,scope,summary,isDefault};
}

export function toggleAudioShots(selected:string[],ids:string[],checked:boolean){
  return checked?[...new Set([...selected,...ids])]:selected.filter(id=>!ids.includes(id));
}
