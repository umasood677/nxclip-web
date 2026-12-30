import {formatStoryClock} from '@/lib/storyCore/contracts/timing';
import {ReviewSoundtrack} from './ReviewSoundtrack';
import {ClipTiming} from './ClipTiming';
import {Activity,Settings2,Blend} from 'lucide-react';
import {useStoryRemovalConfirmation} from './useStoryRemovalConfirmation';
import {useState} from 'react';
import {CheckCircle2,CircleDashed,Sparkles} from 'lucide-react';
import {storyProductionJoins} from '@/lib/storyCore/contracts/production';
import {TRANSITION_EFFECTS,transitionOptions,type ClipTransitionType} from '@/lib/storyCore/contracts/transition-catalog';
import {storySpokenLines} from '@/lib/storyCore/contracts/audio-hierarchy';
import {contentApi} from '@/services/apiClient';
import {ScopedAudioMixer} from './ScopedAudioMixer';
import {StoryEngineNotice} from './StoryEngineNotice';
import {ProductionTimingDetails} from './ProductionTimingDetails';
import type {ReviewProps,reviewShots} from './ReviewWorkspace';

type Inspection=ReviewProps&{source?:{url:string;duration:number};playing:boolean;selected:string;select:(id:string)=>void;shots:ReturnType<typeof reviewShots>;active:number;ready:boolean;seek:(frame:number)=>void;pause:()=>void};
export function ReviewInspector({source,playing,selected,select,direction,board,onBoard,shots,active,ready,seek,pause,backToProduction,busy}:Inspection){
 const removal=useStoryRemovalConfirmation();
 const [tab,setTab]=useState('Review'),[scope,setScope]=useState<'story'|'scene'|'shot'>('story');
 const [saving,setSaving]=useState(false),[error,setError]=useState(''),[analysis,setAnalysis]=useState(false);
 const {shot,item}=shots[active],next=shots[active+1];
 const join=storyProductionJoins(direction,board).find(row=>row.afterShotId===shot.id);
 const max=next?Math.min(36,Math.floor(Math.min(item.durationFrames,next.item.durationFrames)/2)):0;
 const voices=board.voiceTracks?.filter(row=>row.directionId===direction.id&&row.status==='completed'&&!row.muted&&row.audio&&!row.reviewReason)??[];
 const tracks=board.audioTracks?.filter(row=>row.directionId===direction.id)??[];
 const missing=storySpokenLines(direction).filter(line=>!board.voiceTracks?.some(row=>row.directionId===direction.id&&row.lineId===line.lineId&&row.audio&&row.status==="completed"&&!row.reviewReason));
 const issues=shots.filter(row=>!row.approved).map(row=>({id:row.shot.id,text:row.label,frame:row.item.startFrame}));

 const save=async(action:string,extra:Record<string,unknown>)=>{
  if(saving||busy)return;
  setSaving(true);setError('');
  try{onBoard(await contentApi.storyDirector.productionCommand(board.master.id,action,{...extra,directionId:direction.id,shotId:shot.id,expectedVersion:board.version}));}
  catch{setError('Change not saved. Check the placement or refresh this production.');}
  finally{setSaving(false);}
 };
 const change=(type:ClipTransitionType,frames?:number)=>void save('transition',{...(type===join?.type?transitionOptions(join):{}),type,durationFrames:type==='cut'?0:Math.min(max,Math.max(1,frames||join?.durationFrames||12))});
 const joins=storyProductionJoins(direction,board);
 const effects=joins.filter(j=>j.type!=='cut');
 const {durationFrames:total,frameRate}=direction.timeline.output;
 const clock=(frame:number)=>formatStoryClock(frame,frameRate);
 const gaps=shots.filter(({item},i)=>item.startFrame!==(i?shots[i-1].item.startFrame+shots[i-1].item.durationFrames:0)
   ||item.durationFrames<=0||i===shots.length-1&&item.startFrame+item.durationFrames!==total);
 const invalidRange=(row:{startFrame:number;endFrame:number})=>row.startFrame<0||row.endFrame<=row.startFrame||row.endFrame>total;
 const badSpeech=voices.filter(invalidRange),badAudio=tracks.filter(invalidRange);
 const badJoins=effects.filter(j=>{
   const i=shots.findIndex(row=>row.shot.id===j.afterShotId);
   return i<0||!shots[i+1]||j.durationFrames<=0||j.durationFrames>Math.min(shots[i].item.durationFrames,shots[i+1].item.durationFrames)/2;
 });
 const issuesFound=gaps.length+badAudio.length+badSpeech.length+badJoins.length+issues.length;
 const checks=[
  ['Shot readiness', (shots.length-issues.length)+'/'+shots.length+' approved'],
  ['Timeline integrity',gaps.length?gaps.length+' timing issues':clock(total)+' · contiguous'],
  ['Narration timing',badSpeech.length?badSpeech.length+' out of range':voices.length+' speech clips'+(missing.length?' · '+missing.length+' missing':'')],
  ['Audio placement',badAudio.length?badAudio.length+' out of range':tracks.length+' tracks · '+tracks.filter(row=>row.startFrame<item.startFrame+item.durationFrames&&row.endFrame>item.startFrame).length+' here'],
  ['Transitions',(joins.length-effects.length)+' cuts · '+effects.length+' effects'],
  ['Delivery readiness',issuesFound?'Resolve issues':!ready?'Check preview':missing.length?'Review speech':'Check final cut']
 ];
 const findings=<>{checks.map(([label,state])=><div className="rv-check" key={label}>{label}<span>{state}</span></div>)}
 {gaps.map(row=><button key={row.shot.id} onClick={()=>backToProduction(row.shot.id)}>Check timing · {row.shot.title} →</button>)}
 {badJoins.map(row=><button key={row.afterShotId} onClick={()=>backToProduction(row.afterShotId)}>Check transition after shot {shots.findIndex(s=>s.shot.id===row.afterShotId)+1} →</button>)}
 {badSpeech.map(row=><button key={row.lineId} onClick={()=>backToProduction(row.shotIds[0])}>Check speech duration · {clock(row.startFrame)} →</button>)}
</>;
 return <aside className="rv-panel">
 <nav aria-label="Review inspector">{['Review','Audio Mixer','AI Director'].map(name=><button key={name} aria-pressed={tab===name} onClick={()=>setTab(name)}>{name}</button>)}</nav>
 <div className="rv-inside">
 <h3>{active+1} · {shot.title}</h3>
 <button onClick={()=>backToProduction(shot.id)}>Edit shot in Production →</button>
 {error&&<StoryEngineNotice>{error}</StoryEngineNotice>}
 {tab==='Audio Mixer'?<>
  <div className="rv-tools">{(['story','scene','shot'] as const).map(kind=><button key={kind} aria-pressed={scope===kind} onClick={()=>{pause();setScope(kind);}}>{kind==='story'?'Full story':kind==='scene'?'Scene':'Shot'}</button>)}</div>
  <ScopedAudioMixer expanded direction={direction} workspace={board} scope={{kind:scope,id:scope==='story'?direction.id:scope==='scene'?shot.sceneId:shot.id}} disabled={busy||saving} onCommand={command=>void save('audio/update',command)}/>

  <p>Speech mutes affect separate recordings. Embedded voices share the native video audio.</p>
 </>:tab==='AI Director'?<>
  <h3 className="rv-director"><Sparkles size={17}/> AI Story Director</h3>
  <p>Checks saved records only. Watch and listen to judge creative quality.</p>
  <button className="rv-analyze" onClick={()=>setAnalysis(!analysis)}><Sparkles size={14}/>{analysis?'Hide findings':'Review My Production'}</button>
  {analysis?<>{findings}{missing.map(line=><button key={line.lineId} onClick={()=>backToProduction(line.shotIds[0])}>Review missing speech · {clock(line.startFrame)} →</button>)}</>:<div className="rv-areas">{checks.map(([name])=><span key={name}>{name}</span>)}</div>}
 </>:<>
  <details><summary><Activity/>Production readiness <small>{issuesFound||missing.length?"Check cut":ready?"Prepared":"Preparing"}</small></summary>
  <div className="rv-check">Preview media<span>{ready?'Prepared':'Check player'}</span></div>
  {findings}
  {missing.length>0&&<p>{missing.length} planned lines without a current recording. Excluded takes stay silent.</p>}
  {missing.map(line=><div key={line.lineId} className="rv-issue"><button onClick={()=>seek(line.startFrame)}>{line.text.slice(0,70)}</button><button onClick={()=>backToProduction(line.shotIds[0])}>Review speech in Production →</button></div>)}
  </details>
  <ClipTiming source={source} frames={item.durationFrames} fps={frameRate.numerator/frameRate.denominator} playing={playing} range={clock(item.startFrame)+" – "+clock(item.startFrame+item.durationFrames)}/>
  {next&&<details><summary><Blend/>Transition · {join?.type??'cut'}</summary>
   <select aria-label="Transition to next shot" disabled={busy||saving} value={join?.type??'cut'} onChange={e=>change(e.target.value as ClipTransitionType)}>
    {TRANSITION_EFFECTS.map(effect=><option key={effect.id} value={effect.id}>{effect.label}</option>)}
   </select>
   {join&&join.type!=='cut'&&<select aria-label="Transition length" disabled={busy||saving} value={join.durationFrames} onChange={e=>change(join.type,+e.target.value)}>{Array.from({length:max},(_,i)=><option key={i} value={i+1}>{i+1} frames</option>)}</select>}
  </details>}
  <ReviewSoundtrack masterId={board.master.id} tracks={tracks} direction={direction} selected={selected} select={select} seek={seek} pause={pause} disabled={busy||saving}
    command={patch=>void save('audio/update',patch)}
    remove={track=>removal.request({title:'Remove this '+track.role+' track?',description:'The recording stays in your library.',action:'Remove track',run:()=>void save('audio/update',{operation:'remove',trackId:track.id})})}/>
  {removal.dialog}
  <details><summary><Settings2/>Technical Details <small>{(frameRate.numerator/frameRate.denominator).toFixed(2)} fps</small></summary><ProductionTimingDetails direction={direction} board={board} shotId={shot.id}/></details>
  <h3>Shots · {shots.filter(row=>row.approved).length}/{shots.length} approved</h3>
  <div className="rv-chapters">{shots.map((row,i)=><button key={row.shot.id} aria-current={active===i} onClick={()=>seek(row.item.startFrame)}>{row.approved?<CheckCircle2/>:<CircleDashed/>}{i+1} · {row.shot.title}</button>)}</div>
 </>}
 {(tab==='Review'||tab==='AI Director'&&analysis)&&issues.map(issue=><div className="rv-issue" key={issue.id+issue.frame+issue.text}><button onClick={()=>seek(issue.frame)}>{shots.find(row=>row.shot.id===issue.id)?.shot.title} · {issue.text}</button><button onClick={()=>backToProduction(issue.id)}>Fix in Production →</button></div>)}
 </div></aside>;
}
