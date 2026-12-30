import {useEffect,useState,useRef} from 'react';
import {Music2,Wind,AudioLines,Headphones,Ellipsis,Trash2,Volume2,VolumeX,SlidersHorizontal,Check,RotateCcw,Clock3} from 'lucide-react';
import {audioScopeRange,type StoryAudioAssetTrack as Track} from '@/lib/storyCore/contracts/audio-hierarchy';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import {formatStoryRange} from '@/lib/storyCore/contracts/timing';
import {contentApi} from '@/services/apiClient';
import {SourceWave,Seconds} from './TrackSourceEditor';
import {SavedVoiceAudio} from './SavedVoiceAudio';
import {StoryTimingSlider} from './StoryTimingSlider';

type Props={masterId:string;titles?:Map<string,string>;direction:MasterStoryDraft;tracks:Track[];selected:string;select:(id:string)=>void;pause:()=>void;seek:(frame:number)=>void;command:(patch:Record<string,unknown>)=>void;remove:(track:Track)=>void;disabled:boolean};
const groups=[['music','Music',Music2],['ambience','Ambience',Wind],['effects','Effects',AudioLines]] as const;
function useTitle(id:string,known?:string){
 const [title,setTitle]=useState('Loading title…');
 useEffect(()=>{
  let live=true;
  if(known)return;
  contentApi.getContentById(id,{suppressErrorLog:true}).then(value=>{if(live)setTitle(value.title||'Untitled recording');}).catch(()=>{if(live)setTitle('Recording · '+id.slice(0,8));});
  return ()=>{live=false;};
 },[id,known]);
 return known??title;
}

export function ReviewSoundtrack(props:Props){
 const {selected,select,tracks,direction,seek}=props;
 const [titles,setTitles]=useState<Map<string,string>>();
 const [open,setOpen]=useState(!!selected);
 useEffect(()=>{
  if(!open||!tracks.length||titles)return;
  let live=true;
  contentApi.storyDirector.productionCommand<{items:{id:string;title:string}[]}>(props.masterId,'audio/library',{catalogOnly:false})
   .then(({items})=>{if(live)setTitles(new Map(items.map(item=>[item.id,item.title])));}).catch(()=>{if(live)setTitles(new Map());});
  return ()=>{live=false;};
 },[props.masterId,open,tracks.length]);
 const total=direction.timeline.output.durationFrames;
 useEffect(()=>{if(selected)setOpen(true);},[selected]);
 return <details open={open} onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary><Headphones/>Soundtrack <small>{tracks.length} placement{tracks.length===1?'':'s'}</small></summary>
  {!tracks.length&&<p>Add music, ambience or effects in Production.</p>}
  {open&&groups.map(([role,label])=>{
   const lanes:Track[][]=[];
   for(const track of tracks.filter(t=>t.role===role).sort((a,b)=>a.startFrame-b.startFrame)){
    const lane=lanes.find(items=>items[items.length-1].endFrame<=track.startFrame);
    if(lane)lane.push(track);else lanes.push([track]);
   }
   return lanes.map((lane,i)=><div className="rv-overview" data-role={role} key={role+i}>{i?'':label}<div>{lane.map(t=>
    <button key={t.id} aria-current={selected===t.id} aria-label={label+' '+formatStoryRange(t.startFrame,t.endFrame-t.startFrame,direction.timeline.output.frameRate)}
     style={{left:t.startFrame/total*100+'%',width:(t.endFrame-t.startFrame)/total*100+'%'}} onClick={()=>{select(t.id);seek(t.startFrame);}}/>)}</div></div>);
  })}
  {open&&groups.map(([role,label,Icon])=>{
   const items=tracks.filter(t=>t.role===role);
   return items.length>0&&<section key={role} data-role={role} className="rv-group">
    <h3><Icon/>{label} · {items.length}</h3>
    {items.map(track=><Placement key={track.id+track.audio.id} {...props} titles={titles} track={track}/>)}
   </section>;
  })}
 </details>;
}

function Placement(props:Props&{track:Track}){
 const {track:t,direction:d,selected,select,seek,disabled,remove}=props;
 const title=useTitle(t.audio.id,props.titles?props.titles.get(t.audio.id):"Loading title…"),rate=d.timeline.output.frameRate;
 const here=selected===t.id,scope=t.scope;
 const box=useRef<HTMLElement>(null);
 useEffect(()=>{if(here)box.current?.scrollIntoView({block:'nearest'});},[here]);
 const name=scope.kind==='story'?'Full story':scope.kind==='scene'?d.scenes.find(s=>s.id===scope.id)?.title:scope.kind==='shots'?d.shots.filter(s=>scope.shotIds.includes(s.id)).map(s=>s.title).join(' · '):d.shots.find(s=>s.id===scope.id)?.title;
 const length=t.endFrame-t.startFrame;
 return <article ref={box} className="rv-placement" data-active={here}>
  <div className="rv-line">
   <button className="rv-title" aria-expanded={here} title="Locate and edit placement" onClick={()=>{select(here?'':t.id);if(!here)seek(t.startFrame);}}>{title}</button>
   <button aria-label={'Audition and edit '+title} title="Open isolated audition" onClick={()=>select(t.id)}><Headphones/></button>
   <details><summary aria-label="Placement actions"><Ellipsis/></summary><button disabled={disabled} onClick={()=>remove(t)}><Trash2/>Remove</button></details>
  </div>
  <small>{name} · {formatStoryRange(t.startFrame,length,rate)} · {(length*rate.denominator/rate.numerator).toFixed(2)}s</small>
  <div className="rv-line"><small>{t.muted?'Muted':'On'} · {t.approval?'Approved':'Needs approval'}</small>
   <button onClick={()=>select(here?'':t.id)}><SlidersHorizontal/>{here?'Close':'Edit'}</button></div>
  {here&&<Editor key={[t.sourceInFrame,t.volume,t.muted,t.fadeInFrames,t.fadeOutFrames,t.endFrame].join(':')} {...props} title={title}/>}
 </article>;
}

function Editor({track:t,title,tracks,direction,disabled,pause,command}:Props&{track:Track;title:string}){
 const {frameRate:rate,durationFrames}=direction.timeline.output,fps=rate.numerator/rate.denominator;
 const total=t.sourceDurationFrames;
 const boundary=t.scope.kind==='story'?t.endFrame:audioScopeRange(direction,t.scope).endFrame;
 const adjacent=tracks.find(a=>a.id!==t.id&&a.role===t.role&&a.startFrame===boundary&&a.fadeInFrames>0);
 const saved={offset:t.sourceInFrame,volume:t.volume,muted:t.muted,fadeIn:t.fadeInFrames,fadeOut:t.fadeOutFrames,tail:Math.max(0,t.endFrame-boundary)};
 const [draft,set]=useState(saved);
 const {offset,volume,muted,fadeIn,fadeOut,tail}=draft;
 const base=Math.min(t.endFrame,boundary)-t.startFrame,length=base+tail;
 const limit=Math.floor(length/2),dirty=Object.keys(saved).some(k=>draft[k as keyof typeof draft]!==saved[k as keyof typeof saved]);
 const tailMax=Math.min(36,durationFrames-boundary,total-offset-base,adjacent?.fadeInFrames??0);
 const valid=length>0&&offset>=0&&offset+length<=total&&fadeIn<=limit&&fadeOut<=limit;
 const seconds=(frames:number)=>(frames/fps).toFixed(2)+'s';
 const move=(offset:number)=>set({...draft,offset});
 const fades=[['fadeIn','Fade in'],['fadeOut','Fade out']] as const;
 return <div className="at-editor rv-editor">
  <div className="at-caption"><b>Source selection</b>{formatStoryRange(offset,length,rate)}</div>
  {total>0&&<SourceWave id={t.audio.id} total={total} offset={offset} length={length} move={move} fps={fps} disabled={disabled||length>total} fades={[fadeIn,fadeOut]}/>}
  <div className="at-scale">0s<span>{total>length?'Drag range':'Full source'} · {seconds(length)}</span>{seconds(total)}</div>
  <small>Solo preview · Placement gain only</small>
  {valid?<SavedVoiceAudio compact kindLabel="audio" label={title} audioId={t.audio.id} passage={{start:offset/fps,end:(offset+length)/fps}} onPlay={pause}
    solo={{volume,muted,fadeIn:fadeIn/fps,fadeOut:fadeOut/fps}}/>:<p role="alert">Check the source range and fade lengths.</p>}
  {fades.map(([key,label])=><label className="rv-slider" key={key}>{label}<StoryTimingSlider min={0} max={limit} disabled={disabled||!limit} value={draft[key]} onChange={e=>set({...draft,[key]:+e.target.value})}/><span>{seconds(draft[key])}</span></label>)}
  <div className="rv-slider"><button disabled={disabled} aria-label={muted?'Unmute placement':'Mute placement'} aria-pressed={muted} onClick={()=>set({...draft,muted:!muted})}>{muted?<VolumeX/>:<Volume2/>}Track</button>
   <StoryTimingSlider aria-label="Placement volume" disabled={disabled} min={0} max={1} step={.01} value={volume} onChange={e=>set({...draft,volume:+e.target.value})}/><span>{Math.round(volume*100)}%</span></div>
  <details><summary><Clock3/>Advanced Timing</summary><div className="at-fields">
   <Seconds label="Source offset" frames={offset} max={Math.max(0,total-length)} fps={fps} disabled={disabled} onChange={move}/>
   {fades.map(([key,label])=><Seconds key={key} label={label} frames={draft[key]} max={limit} fps={fps} disabled={disabled} onChange={value=>set({...draft,[key]:value})}/>)}
   {adjacent&&t.endFrame>=boundary&&tailMax>0&&tailMax>=tail&&<Seconds label="Crossfade tail" frames={tail} max={tailMax} fps={fps} disabled={disabled} onChange={value=>set({...draft,tail:value,fadeOut:value})}/>}
  </div></details>
  <div className="rv-line">{dirty?<><button disabled={disabled} onClick={()=>set(saved)}><RotateCcw/>Reset</button>
   <button className="rv-apply" disabled={disabled||!valid} onClick={()=>{pause();command({operation:'track',trackId:t.id,volume,muted,fadeInFrames:fadeIn,fadeOutFrames:fadeOut,...(offset!==saved.offset?{sourceInFrame:offset}:{}),...(tail!==saved.tail?{tailFrames:tail}:{})});}}><Check/>Apply Changes</button></>
   :!t.approval&&<button disabled={disabled||!valid} onClick={()=>command({operation:'approve',trackId:t.id})}><Check/>Approve placement</button>}</div>
 </div>;
}
