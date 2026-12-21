import {useState} from 'react';
import {Clapperboard} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from '@/components/ui/dialog';
import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';

export function FoundationDirectionSummary({direction}:{direction:MasterStoryDraft}){
 const continuity=direction.bible.continuity;
 const [open,setOpen]=useState(false);
 return <><Button size="sm" variant="ghost" className="vf-direction-details-link" onClick={()=>setOpen(true)}><Clapperboard size={13}/>Direction details</Button><Dialog open={open} onOpenChange={setOpen}><DialogContent className="vf-direction-details-dialog">
  <DialogTitle>{direction.title}</DialogTitle><DialogDescription>{direction.scenes.length} scenes · {direction.shots.length} shots</DialogDescription>
  <section className="vf-direction-context" aria-label="Selected direction treatment" data-direction-id={direction.id}><p>{direction.narrative.concept}</p>
  <h3>Direction treatment</h3><p>{direction.narrative.treatment}</p><dl>
   {[["Character rendering",continuity.characterAppearance],["Lighting",continuity.lighting],["Colour treatment",continuity.palette]].map(([label,value])=>value?<div key={label}><dt>{label}</dt><dd>{value}</dd></div>:null)}
  </dl></section>
 </DialogContent></Dialog></>;
}
