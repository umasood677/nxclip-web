import type {ProductionStyleId} from '@/lib/storyCore/contracts/production-style';
export interface ProductionStyleArtwork {sheet:1|2|3;sourceWidth:number;sourceHeight:number;x:number;y:number;width:number;height:number}
const first={sheet:1,sourceWidth:855,sourceHeight:662,width:378,height:236} as const;
const second={sheet:2,sourceWidth:835,sourceHeight:655,width:378,height:236} as const;
const third={sheet:3,sourceWidth:802,sourceHeight:342,width:379,height:235} as const;
/** Owner-approved raster artwork. Canonical style definitions and IDs remain in Story Core. */
export const PRODUCTION_STYLE_ARTWORK:Record<ProductionStyleId,ProductionStyleArtwork>={
 auto:{...third,x:13,y:16},
 'live-action':{...first,x:46,y:23},
 'cinematic-cgi':{...first,x:436,y:23},
 'animation-3d':{...first,x:46,y:346},
 'animation-2d':{...first,x:436,y:346},
 illustration:{...second,x:32,y:14,height:237},
 documentary:{...second,x:422,y:14,height:237},
 'stop-motion':{...second,x:32,y:337},
 commercial:{...second,x:422,y:337},
 custom:{...third,x:402,y:16},
};
