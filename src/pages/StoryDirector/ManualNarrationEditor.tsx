import {manualNarrationSaveError} from './manualNarrationError';
import {useRef,useState} from 'react';
import {LoaderCircle,Pencil,Trash2} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from '@/components/ui/dialog';
import {audioScopeRange,type StoryAudioScope} from '@/lib/storyCore/contracts/audio-hierarchy';
import {narrationScopeLines,type ManualNarrationEdit} from '@/lib/storyCore/contracts/narration-edit';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import type {StoryProductionWorkspace} from '@/lib/storyCore/contracts/production';
import {formatStoryRange} from '@/lib/storyCore/contracts/timing';
import {StoryEngineNotice} from './StoryEngineNotice';
import './manualNarrationEditor.css';

export type SaveManualNarration=(edit:ManualNarrationEdit)=>Promise<void>;
export function ManualNarrationEditor({direction,workspace,scope,disabled,onSave,lineId,iconOnly=false,triggerLabel}:{lineId?:string;iconOnly?:boolean;triggerLabel?:string;direction:MasterStoryDraft;workspace:StoryProductionWorkspace;scope:StoryAudioScope;disabled:boolean;onSave:SaveManualNarration}){
 const [open,setOpen]=useState(false),[target,setTarget]=useState('replace'),[text,setText]=useState(''),[speaker,setSpeaker]=useState('narrator'),[confirmed,setConfirmed]=useState(false),[removing,setRemoving]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(''),lock=useRef(false);
 const lines=narrationScopeLines(direction,scope),selected=lines.find(line=>line.lineId===target),replace=target==='replace',name=scope.kind==='story'?'full story':scope.kind;
 const range=audioScopeRange(direction,scope),affected=replace?lines:selected?[selected]:[],outside=lines.some(line=>line.startFrame<range.startFrame||line.endFrame>range.endFrame);
 const pending=workspace.voiceTracks?.some(track=>track.directionId===direction.id&&affected.some(line=>line.lineId===track.lineId)&&(track.status==='pending'||track.replacementRequest?.status==='pending'));
 const recorded=workspace.voiceTracks?.filter(track=>track.directionId===direction.id&&affected.some(line=>line.lineId===track.lineId)&&track.audio).length??0;
 const choose=(id:string)=>{const line=lines.find(value=>value.lineId===id);setTarget(id);setText(line?.text??'');setSpeaker(line?.speakerId??lines[0]?.speakerId??'narrator');setConfirmed(false);setRemoving(false);setError('');};
 const show=()=>{choose(lineId??lines[0]?.lineId??'replace');setOpen(true);};
 const save=async(remove=false)=>{if(lock.current)return;lock.current=true;setSaving(true);setError('');try{
  await onSave({scope,operation:remove?'remove-line':replace?'replace-scope':'edit-line',...(replace?{speakerId:speaker,confirmReplace:confirmed}:{lineId:target,...(remove?{confirmReplace:true}:{})}),...(!remove?{text}: {})});setOpen(false);
 }catch(reason){setError(manualNarrationSaveError(reason));}finally{lock.current=false;setSaving(false);}};
 const window=selected??range;
 return <><button className={iconOnly?"sa-narration-edit-icon":"sa-line-refine-link"} type="button" title={triggerLabel??"Edit this narration"} data-edit-narration={lineId} aria-label={`${triggerLabel??"Edit narration"} for ${name}${lineId?": "+(lines.find(line=>line.lineId===lineId)?.text.slice(0,80)??"selected line"):""}`} disabled={disabled||!!lineId&&!lines.some(line=>line.lineId===lineId)} onClick={show}><Pencil size={13} aria-hidden="true"/>{!iconOnly&&(triggerLabel??"Edit narration")}</button><Dialog open={open} disablePointerDismissal onOpenChange={(value,event)=>{if(saving)event.cancel();else setOpen(value);}}><DialogContent className="mn-editor">
  <DialogTitle>Edit narration · {name}</DialogTitle><DialogDescription>Use your own words. Saving is free; speech generation needs a separate cost approval.</DialogDescription>
  <label>Edit<select value={target} disabled={saving} onChange={event=>choose(event.target.value)}>{lines.map((line,index)=><option key={line.lineId} value={line.lineId}>{index+1}. {line.shotIds.length>1?'Shared narration':direction.shots.find(shot=>shot.id===line.shotIds[0])?.title??'Narration'} · {line.text.slice(0,55)}</option>)}<option value="replace">{lines.length?'Replace with':'Add'} one {name} narration</option></select></label>
  {replace&&<label>Speaker<select value={speaker} disabled={saving} onChange={event=>setSpeaker(event.target.value)}><option value="narrator">Narrator</option>{direction.bible.characters.map(character=><option key={character.id} value={character.id}>{character.name}</option>)}</select></label>}
  <label>Your narration<textarea value={text} maxLength={4000} rows={6} disabled={saving} onChange={event=>{setText(event.target.value);setRemoving(false);}} placeholder="Enter the exact words you want spoken."/><small>{text.length} / 4,000 characters</small></label>
  <p className="mn-window">Speaking window: {formatStoryRange(window.startFrame,window.endFrame-window.startFrame,direction.timeline.output.frameRate)}{replace&&scope.kind!=='shot'?' · One continuous narration across this '+name+'.':''}{!replace&&selected&&selected.shotIds.length>1?' · Changes the complete shared line.':''}</p>
  {replace&&lines.length>0&&<><details><summary>{lines.length} existing {lines.length===1?'line':'lines'} to replace</summary>{lines.map(line=><blockquote key={line.lineId}>{line.text}</blockquote>)}</details><label className="mn-confirm"><input type="checkbox" checked={confirmed} disabled={saving} onChange={event=>setConfirmed(event.target.checked)}/>Replace the existing narration in this {name}.</label></>}
  {replace&&outside&&<StoryEngineNotice>A narration extends beyond this {name}. Edit that line directly, or replace it from its full scene or story.</StoryEngineNotice>}
  {!!recorded&&<StoryEngineNotice>Existing recordings are retained and marked for review. They will not play with the changed narration.</StoryEngineNotice>}
  {pending&&<StoryEngineNotice>Check the pending voice request before editing these words.</StoryEngineNotice>}
  {error&&<StoryEngineNotice>{error}</StoryEngineNotice>}
  {removing&&<StoryEngineNotice>Remove this narration from the active plan? Its saved recording and animation are kept.</StoryEngineNotice>}
  <footer>{removing?<><Button variant="outline" disabled={saving} onClick={()=>setRemoving(false)}>Keep narration</Button><Button variant="destructive" disabled={saving||pending} onClick={()=>void save(true)}>{saving?<LoaderCircle size={14} className="animate-spin motion-reduce:animate-none"/>:<Trash2 size={14}/>}Remove narration</Button></>:<>{selected&&<Button variant="ghost" disabled={saving||pending} onClick={()=>setRemoving(true)}><Trash2 size={13}/>Remove</Button>}<Button variant="outline" disabled={saving} onClick={()=>setOpen(false)}>Cancel</Button><Button disabled={saving||pending||!text.trim()||!replace&&text.trim()===selected?.text||replace&&(outside||!!lines.length&&!confirmed)} onClick={()=>void save()}>{saving?<><LoaderCircle size={14} className="animate-spin motion-reduce:animate-none"/>Saving…</>:'Save narration'}</Button></>}</footer>
 </DialogContent></Dialog></>;
}
