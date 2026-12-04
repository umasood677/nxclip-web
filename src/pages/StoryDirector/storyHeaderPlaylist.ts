import {STORY_ENGINE_ARTWORK,type ProductionStyleArtwork} from './productionStyleArtworkRegistry';
export type HeaderItem={id:string;kind:'image';artwork:ProductionStyleArtwork;duration:number}|{id:string;kind:'video';src:string;start:number;end:number;poster:string;label:string};
const original='/story-engine/cinematic-montage-v2.mp4?edit=editorial-3';
export const HEADER_ITEMS:readonly HeaderItem[]=[
 ...[[0,5],[5,10],[10,16],[16,22]].map(([start,end],i)=>({id:'original-'+i,kind:'video' as const,src:original,start,end,poster:STORY_ENGINE_ARTWORK.hero[0].src,label:'Original Story Engine cinematic animation'})),
 ...['sintel','big-buck-bunny','elephants-dream'].map(name=>({id:name,kind:'video' as const,src:'/story-engine/open-films/'+name+'.mp4',start:0,end:6,poster:'/story-engine/open-films/'+name+'.webp',label:name==='sintel'?'Sintel cinematic excerpt':name==='big-buck-bunny'?'Big Buck Bunny cinematic excerpt':'Elephants Dream cinematic excerpt'})),
 ...STORY_ENGINE_ARTWORK.hero.map((artwork,i)=>({id:'still-'+i,kind:'image' as const,artwork,duration:7})),
];
/** Shuffle each medium independently, then interleave: retain all footage and stills. */
export function shuffledHeaderPlaylist(random:()=>number=Math.random,previousFirst?:string):HeaderItem[]{
 const shuffle=(rows:HeaderItem[])=>{for(let i=rows.length-1;i>0;i--){const j=Math.floor(Math.max(0,Math.min(.999999999,random()))*(i+1));[rows[i],rows[j]]=[rows[j],rows[i]];}return rows;};
 const videos=shuffle(HEADER_ITEMS.filter(item=>item.kind==='video')),images=shuffle(HEADER_ITEMS.filter(item=>item.kind==='image'));
 const firstVideo=random()<.5,items:HeaderItem[]=[];
 while(videos.length||images.length){const a=firstVideo?videos:images,b=firstVideo?images:videos;if(a.length)items.push(a.shift()!);if(b.length)items.push(b.shift()!);}
 if(items[0]?.id===previousFirst)items.push(items.shift()!);
 return items;
}
