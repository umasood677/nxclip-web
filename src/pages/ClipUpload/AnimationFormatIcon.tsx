export function AnimationFormatIcon({aspect}:{aspect:string}){
 const [width,height]=aspect.split(':').map(Number),ratio=width/height;
 const w=ratio>=1?18:18*ratio,h=ratio>=1?18/ratio:18;
 return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"><rect x={(24-w)/2} y={(24-h)/2} width={w} height={h} rx="1.5"/></svg>;
}
