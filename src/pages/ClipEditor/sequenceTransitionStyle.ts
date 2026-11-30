/** Incoming picture over the outgoing frame, driven by the shared join clock. */
export function sequenceTransitionStyle(type:string,progress:number) {
  const p=Math.max(0,Math.min(1,progress));
  if(type==='wipe')return {opacity:1,clipPath:`inset(0 ${(1-p)*100}% 0 0)`,transform:'none',filter:'none'};
  if(type==='slide')return {opacity:1,clipPath:'none',transform:`translateY(${(1-p)*100}%)`,filter:'none'};
  if(type==='flash')return {opacity:1,clipPath:'none',transform:'none',filter:`brightness(${1+7*(1-p)})`};
  if(type==='cut'||type==='none')return {opacity:1,clipPath:'none',transform:'none',filter:'none'};
  return {opacity:p,clipPath:'none',transform:'none',filter:'none'};
}
