import type {ComponentProps} from 'react';
import {LoaderCircle} from 'lucide-react';
import {Button} from '@/components/ui/button';

/** Keep the idle content in flow; only this shot's progress overlays its button. */
export function StoryboardShotActionButton({pendingLabel,blocked,children,onClick,disabled,...props}:ComponentProps<typeof Button>&{pendingLabel?:string;blocked?:boolean}){
 return <Button {...props} disabled={disabled||!!pendingLabel} aria-disabled={blocked||disabled||!!pendingLabel||undefined} aria-busy={!!pendingLabel||undefined} data-shot-pending={!!pendingLabel} onClick={event=>{if(!blocked&&!disabled&&!pendingLabel)onClick?.(event);}}>
  <span className="sb-shot-action-content" aria-hidden={!!pendingLabel||undefined}>{children}</span>
  {pendingLabel&&<span className="sb-shot-action-progress"><LoaderCircle size={12} className="animate-spin" aria-hidden="true"/><span>{pendingLabel}</span></span>}
 </Button>;
}
