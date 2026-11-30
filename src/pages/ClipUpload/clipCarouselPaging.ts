/** Advance a visible group without leaving empty space after the final tile. */
export function clipCarouselPageOffset(scrollLeft:number,viewportWidth:number,gap:number,direction:-1|1,scrollWidth:number):number {
  const pageWidth=Math.max(1,viewportWidth+Math.max(0,gap));
  const maxOffset=Math.max(0,scrollWidth-viewportWidth);
  const current=Math.min(maxOffset,Math.max(0,scrollLeft));
  return Math.min(maxOffset,Math.max(0,current+direction*pageWidth));
}
