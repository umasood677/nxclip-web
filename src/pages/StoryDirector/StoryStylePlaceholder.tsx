import type {MasterStoryDraft} from '@/lib/storyCore/contracts/planning';
import {PRODUCTION_STYLES,productionStyleProfile,type ProductionStyleId,type ProductionStyleSelection} from '@/lib/storyCore/contracts/production-style';
import {PRODUCTION_STYLE_ARTWORK} from './productionStyleArtworkRegistry';
import './storyStylePlaceholder.css';

const concreteStyle=(selection?:ProductionStyleSelection)=>selection?.resolvedId??(selection?.selectedId!=='auto'?selection?.selectedId:undefined);
const styleKey=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]/g,'');
const namedStyle=(value?:string)=>value?PRODUCTION_STYLES.find(style=>style.id!=='auto'&&(styleKey(style.label)===styleKey(value)||styleKey(style.id)===styleKey(value)))?.id:undefined;
/** Saved production medium outranks unresolved Auto input. Never mix category pools. */
export function storyPlaceholderStyle(story:MasterStoryDraft):ProductionStyleId{
 const continuity=story.bible.continuity;
 return concreteStyle(continuity.productionStyle)??namedStyle(continuity.productionMedium)??namedStyle(continuity.style)??concreteStyle(story.input?.productionStyle)??namedStyle(story.input?.style)??'auto';
}
/** Shallow scene/shot tiles need scene compositions, not face-cropped portrait examples.
 * Filter inside the selected style only; never borrow another style's artwork. */
export function storyPlaceholderArtwork(style:ProductionStyleId){
 const approved=PRODUCTION_STYLE_ARTWORK[style],landscape=approved.filter(art=>art.width/art.height>=1.6);
 return landscape.length?landscape:approved;
}
/** Approved style examples are display-only placeholders, never generated shot assets. */
export function StoryStylePlaceholder({story,variant=0,compact=false}:{story:MasterStoryDraft;variant?:number;compact?:boolean}){
 const style=storyPlaceholderStyle(story);
 const artworks=storyPlaceholderArtwork(style),art=artworks[Math.abs(variant)%artworks.length];
 return <div className={'sd-style-placeholder'+(compact?' is-compact':'')} data-production-style={style} aria-label={`${productionStyleProfile(style).label} style reference. Visuals not generated.`}>
  <img src={art.src} alt={`${productionStyleProfile(style).label} example artwork`} width={art.width} height={art.height} loading="lazy" decoding="async" draggable={false}/>
  <span className="sd-style-placeholder-tag">Visuals not generated</span>
 </div>;
}
