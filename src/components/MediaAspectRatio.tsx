import {Ratio} from 'lucide-react';
import {cn} from '@/lib/utils';

/** Format actual media proportions without inventing a default for unknown media. */
export function mediaAspectLabel(declared?:string|null,measured?:number|null):string|null {
  const parts=declared?.trim().split(/[:/]/).map(Number);
  const tokenRatio=parts?.length===2&&parts.every(n=>Number.isFinite(n)&&n>0)?parts[0]/parts[1]:null;
  const ratio=measured&&Number.isFinite(measured)&&measured>0?measured:tokenRatio;
  if(!ratio)return null;
  const formats=[[1,1],[9,16],[16,9],[4,5],[3,4],[4,3],[2,3],[3,2],[21,9],[2,1]];
  const standard=formats.find(([w,h])=>Math.abs(w/h-ratio)/ratio<0.012);
  if(standard)return `${standard[0]}:${standard[1]}`;
  if(parts&&tokenRatio&&Math.abs(tokenRatio-ratio)/ratio<0.012)return `${parts[0]}:${parts[1]}`;
  return `${Number(ratio.toFixed(2))}:1`;
}
export function MediaAspectRatio({value,measured,className}:{value?:string|null;measured?:number|null;className?:string}) {
  const label=mediaAspectLabel(value,measured);
  if(!label)return null;
  return <span title={`Aspect ratio ${label}`} aria-label={`Aspect ratio ${label}`} className={cn('inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] font-medium tabular-nums',className)}><Ratio size={12} aria-hidden="true"/>{label}</span>;
}
