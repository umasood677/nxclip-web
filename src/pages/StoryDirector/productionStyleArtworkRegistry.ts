import type {ProductionStyleId} from '@/lib/storyCore/contracts/production-style';
export interface ProductionStyleArtwork {src:string;original:string;width:number;height:number}
export const artworkFile=(file:string):ProductionStyleArtwork=>{const row=ARTWORK_FILES[file];if(!row)throw Error('Unknown approved artwork: '+file);return row;};
const ARTWORK_FILES:Record<string,ProductionStyleArtwork>={
  "2d-animation-v1.png": {
    "src": "/story-engine/production-styles/approved/previews/2d-animation-v1.webp",
    "original": "2d-animation-v1.png",
    "width": 960,
    "height": 540
  },
  "2d-animation-v2.png": {
    "src": "/story-engine/production-styles/approved/previews/2d-animation-v2.webp",
    "original": "2d-animation-v2.png",
    "width": 960,
    "height": 540
  },
  "2d-animation-v3.png": {
    "src": "/story-engine/production-styles/approved/previews/2d-animation-v3.webp",
    "original": "2d-animation-v3.png",
    "width": 960,
    "height": 540
  },
  "3d-animation-01-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/3d-animation-01-v4.webp",
    "original": "3d-animation-01-v4.png",
    "width": 512,
    "height": 640
  },
  "3d-animation-02-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/3d-animation-02-v4.webp",
    "original": "3d-animation-02-v4.png",
    "width": 640,
    "height": 640
  },
  "3d-animation-v1.png": {
    "src": "/story-engine/production-styles/approved/previews/3d-animation-v1.webp",
    "original": "3d-animation-v1.png",
    "width": 960,
    "height": 540
  },
  "3d-animation-v2.png": {
    "src": "/story-engine/production-styles/approved/previews/3d-animation-v2.webp",
    "original": "3d-animation-v2.png",
    "width": 960,
    "height": 540
  },
  "3d-animation-v3.png": {
    "src": "/story-engine/production-styles/approved/previews/3d-animation-v3.webp",
    "original": "3d-animation-v3.png",
    "width": 960,
    "height": 540
  },
  "artistic-illustration-v1.png": {
    "src": "/story-engine/production-styles/approved/previews/artistic-illustration-v1.webp",
    "original": "artistic-illustration-v1.png",
    "width": 960,
    "height": 540
  },
  "artistic-illustration-v2.png": {
    "src": "/story-engine/production-styles/approved/previews/artistic-illustration-v2.webp",
    "original": "artistic-illustration-v2.png",
    "width": 960,
    "height": 540
  },
  "artistic-illustration-v3.png": {
    "src": "/story-engine/production-styles/approved/previews/artistic-illustration-v3.webp",
    "original": "artistic-illustration-v3.png",
    "width": 960,
    "height": 540
  },
  "Auto-v1.png": {
    "src": "/story-engine/production-styles/approved/previews/Auto-v1.webp",
    "original": "Auto-v1.png",
    "width": 960,
    "height": 540
  },
  "Auto-v2.png": {
    "src": "/story-engine/production-styles/approved/previews/Auto-v2.webp",
    "original": "Auto-v2.png",
    "width": 960,
    "height": 540
  },
  "auto-v3.png": {
    "src": "/story-engine/production-styles/approved/previews/auto-v3.webp",
    "original": "auto-v3.png",
    "width": 960,
    "height": 540
  },
  "Burgundy Portrait with Red Lipstick-1.png": {
    "src": "/story-engine/production-styles/approved/previews/Burgundy Portrait with Red Lipstick-1.webp",
    "original": "Burgundy Portrait with Red Lipstick-1.png",
    "width": 512,
    "height": 640
  },
  "Cinematic Café Portrait with Gold Accents-4.png": {
    "src": "/story-engine/production-styles/approved/previews/Cinematic Café Portrait with Gold Accents-4.webp",
    "original": "Cinematic Café Portrait with Gold Accents-4.png",
    "width": 512,
    "height": 640
  },
  "Cinematic Portrait in Burgundy Glow-2.png": {
    "src": "/story-engine/production-styles/approved/previews/Cinematic Portrait in Burgundy Glow-2.webp",
    "original": "Cinematic Portrait in Burgundy Glow-2.png",
    "width": 512,
    "height": 640
  },
  "Cinematic Portrait with Burgundy Arches-5.png": {
    "src": "/story-engine/production-styles/approved/previews/Cinematic Portrait with Burgundy Arches-5.webp",
    "original": "Cinematic Portrait with Burgundy Arches-5.png",
    "width": 512,
    "height": 640
  },
  "cinematic-cgi-01-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/cinematic-cgi-01-v4.webp",
    "original": "cinematic-cgi-01-v4.png",
    "width": 512,
    "height": 640
  },
  "cinematic-cgi-02-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/cinematic-cgi-02-v4.webp",
    "original": "cinematic-cgi-02-v4.png",
    "width": 640,
    "height": 640
  },
  "cinematic-cgi-03-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/cinematic-cgi-03-v4.webp",
    "original": "cinematic-cgi-03-v4.png",
    "width": 512,
    "height": 640
  },
  "cinematic-cgi-04-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/cinematic-cgi-04-v4.webp",
    "original": "cinematic-cgi-04-v4.png",
    "width": 512,
    "height": 640
  },
  "cinematic-cgi-05-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/cinematic-cgi-05-v4.webp",
    "original": "cinematic-cgi-05-v4.png",
    "width": 960,
    "height": 540
  },
  "cinematic-cgi-v1.png": {
    "src": "/story-engine/production-styles/approved/previews/cinematic-cgi-v1.webp",
    "original": "cinematic-cgi-v1.png",
    "width": 960,
    "height": 540
  },
  "cinematic-cgi-v2.png": {
    "src": "/story-engine/production-styles/approved/previews/cinematic-cgi-v2.webp",
    "original": "cinematic-cgi-v2.png",
    "width": 960,
    "height": 540
  },
  "cinematic-cgi-v3.png": {
    "src": "/story-engine/production-styles/approved/previews/cinematic-cgi-v3.webp",
    "original": "cinematic-cgi-v3.png",
    "width": 960,
    "height": 540
  },
  "commercial-cinematic-01-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/commercial-cinematic-01-v4.webp",
    "original": "commercial-cinematic-01-v4.png",
    "width": 512,
    "height": 640
  },
  "commercial-cinematic-02-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/commercial-cinematic-02-v4.webp",
    "original": "commercial-cinematic-02-v4.png",
    "width": 960,
    "height": 540
  },
  "commercial-cinematic-v1.png": {
    "src": "/story-engine/production-styles/approved/previews/commercial-cinematic-v1.webp",
    "original": "commercial-cinematic-v1.png",
    "width": 960,
    "height": 540
  },
  "commercial-cinematic-v2.png": {
    "src": "/story-engine/production-styles/approved/previews/commercial-cinematic-v2.webp",
    "original": "commercial-cinematic-v2.png",
    "width": 960,
    "height": 540
  },
  "commercial-cinematic-v3.png": {
    "src": "/story-engine/production-styles/approved/previews/commercial-cinematic-v3.webp",
    "original": "commercial-cinematic-v3.png",
    "width": 960,
    "height": 540
  },
  "custom-visual-style-v1.png": {
    "src": "/story-engine/production-styles/approved/previews/custom-visual-style-v1.webp",
    "original": "custom-visual-style-v1.png",
    "width": 960,
    "height": 540
  },
  "custom-visual-style-v2.png": {
    "src": "/story-engine/production-styles/approved/previews/custom-visual-style-v2.webp",
    "original": "custom-visual-style-v2.png",
    "width": 960,
    "height": 540
  },
  "custom-visual-style-v3.png": {
    "src": "/story-engine/production-styles/approved/previews/custom-visual-style-v3.webp",
    "original": "custom-visual-style-v3.png",
    "width": 960,
    "height": 540
  },
  "documentary-realism-01-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/documentary-realism-01-v4.webp",
    "original": "documentary-realism-01-v4.png",
    "width": 640,
    "height": 640
  },
  "documentary-realism-02-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/documentary-realism-02-v4.webp",
    "original": "documentary-realism-02-v4.png",
    "width": 960,
    "height": 540
  },
  "documentary-realism-03-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/documentary-realism-03-v4.webp",
    "original": "documentary-realism-03-v4.png",
    "width": 960,
    "height": 540
  },
  "documentary-realism-04-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/documentary-realism-04-v4.webp",
    "original": "documentary-realism-04-v4.png",
    "width": 960,
    "height": 540
  },
  "documentary-realism-v1.png": {
    "src": "/story-engine/production-styles/approved/previews/documentary-realism-v1.webp",
    "original": "documentary-realism-v1.png",
    "width": 960,
    "height": 540
  },
  "documentary-realism-v2.png": {
    "src": "/story-engine/production-styles/approved/previews/documentary-realism-v2.webp",
    "original": "documentary-realism-v2.png",
    "width": 960,
    "height": 540
  },
  "documentary-realism-v3.png": {
    "src": "/story-engine/production-styles/approved/previews/documentary-realism-v3.webp",
    "original": "documentary-realism-v3.png",
    "width": 960,
    "height": 540
  },
  "live-action-realism-01-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/live-action-realism-01-v4.webp",
    "original": "live-action-realism-01-v4.png",
    "width": 640,
    "height": 640
  },
  "live-action-realism-02-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/live-action-realism-02-v4.webp",
    "original": "live-action-realism-02-v4.png",
    "width": 512,
    "height": 640
  },
  "live-action-realism-03-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/live-action-realism-03-v4.webp",
    "original": "live-action-realism-03-v4.png",
    "width": 640,
    "height": 640
  },
  "live-action-realism-04-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/live-action-realism-04-v4.webp",
    "original": "live-action-realism-04-v4.png",
    "width": 640,
    "height": 640
  },
  "live-action-realism-v1.png": {
    "src": "/story-engine/production-styles/approved/previews/live-action-realism-v1.webp",
    "original": "live-action-realism-v1.png",
    "width": 960,
    "height": 540
  },
  "live-action-realism-v2.png": {
    "src": "/story-engine/production-styles/approved/previews/live-action-realism-v2.webp",
    "original": "live-action-realism-v2.png",
    "width": 960,
    "height": 540
  },
  "live-action-realism-v3.png": {
    "src": "/story-engine/production-styles/approved/previews/live-action-realism-v3.webp",
    "original": "live-action-realism-v3.png",
    "width": 960,
    "height": 540
  },
  "Neon Lounge Portrait with Gold Accents-6.png": {
    "src": "/story-engine/production-styles/approved/previews/Neon Lounge Portrait with Gold Accents-6.webp",
    "original": "Neon Lounge Portrait with Gold Accents-6.png",
    "width": 512,
    "height": 640
  },
  "Polished Portrait with Gold Accents-2.png": {
    "src": "/story-engine/production-styles/approved/previews/Polished Portrait with Gold Accents-2.webp",
    "original": "Polished Portrait with Gold Accents-2.png",
    "width": 512,
    "height": 640
  },
  "stop-motion-01-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/stop-motion-01-v4.webp",
    "original": "stop-motion-01-v4.png",
    "width": 960,
    "height": 540
  },
  "stop-motion-02-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/stop-motion-02-v4.webp",
    "original": "stop-motion-02-v4.png",
    "width": 960,
    "height": 540
  },
  "stop-motion-03-v4.png": {
    "src": "/story-engine/production-styles/approved/previews/stop-motion-03-v4.webp",
    "original": "stop-motion-03-v4.png",
    "width": 960,
    "height": 540
  },
  "stop-motion-v1.png": {
    "src": "/story-engine/production-styles/approved/previews/stop-motion-v1.webp",
    "original": "stop-motion-v1.png",
    "width": 960,
    "height": 540
  },
  "stop-motion-v2.png": {
    "src": "/story-engine/production-styles/approved/previews/stop-motion-v2.webp",
    "original": "stop-motion-v2.png",
    "width": 960,
    "height": 540
  },
  "stop-motion-v3.png": {
    "src": "/story-engine/production-styles/approved/previews/stop-motion-v3.webp",
    "original": "stop-motion-v3.png",
    "width": 960,
    "height": 540
  }
};
/** Filename-matched owner variations; Auto never borrows another style. */
export const PRODUCTION_STYLE_ARTWORK:Record<ProductionStyleId,readonly ProductionStyleArtwork[]>={
"auto":[artworkFile("Auto-v1.png"),artworkFile("Auto-v2.png"),artworkFile("auto-v3.png")],
"live-action":[artworkFile("live-action-realism-v1.png"),artworkFile("live-action-realism-v2.png"),artworkFile("live-action-realism-v3.png"),artworkFile("live-action-realism-01-v4.png"),artworkFile("live-action-realism-02-v4.png"),artworkFile("live-action-realism-03-v4.png"),artworkFile("live-action-realism-04-v4.png")],
"cinematic-cgi":[artworkFile("cinematic-cgi-v1.png"),artworkFile("cinematic-cgi-v2.png"),artworkFile("cinematic-cgi-v3.png"),artworkFile("cinematic-cgi-01-v4.png"),artworkFile("cinematic-cgi-02-v4.png"),artworkFile("cinematic-cgi-03-v4.png"),artworkFile("cinematic-cgi-04-v4.png"),artworkFile("cinematic-cgi-05-v4.png")],
"animation-3d":[artworkFile("3d-animation-v1.png"),artworkFile("3d-animation-v2.png"),artworkFile("3d-animation-v3.png"),artworkFile("3d-animation-01-v4.png"),artworkFile("3d-animation-02-v4.png")],
"animation-2d":[artworkFile("2d-animation-v1.png"),artworkFile("2d-animation-v2.png"),artworkFile("2d-animation-v3.png")],
"illustration":[artworkFile("artistic-illustration-v1.png"),artworkFile("artistic-illustration-v2.png"),artworkFile("artistic-illustration-v3.png")],
"documentary":[artworkFile("documentary-realism-v1.png"),artworkFile("documentary-realism-v2.png"),artworkFile("documentary-realism-v3.png"),artworkFile("documentary-realism-01-v4.png"),artworkFile("documentary-realism-02-v4.png"),artworkFile("documentary-realism-03-v4.png"),artworkFile("documentary-realism-04-v4.png")],
"stop-motion":[artworkFile("stop-motion-v1.png"),artworkFile("stop-motion-v2.png"),artworkFile("stop-motion-v3.png"),artworkFile("stop-motion-01-v4.png"),artworkFile("stop-motion-02-v4.png"),artworkFile("stop-motion-03-v4.png")],
"commercial":[artworkFile("commercial-cinematic-v1.png"),artworkFile("commercial-cinematic-v2.png"),artworkFile("commercial-cinematic-v3.png"),artworkFile("commercial-cinematic-01-v4.png"),artworkFile("commercial-cinematic-02-v4.png")],
"custom":[artworkFile("custom-visual-style-v1.png"),artworkFile("custom-visual-style-v2.png"),artworkFile("custom-visual-style-v3.png")],
};
export const STORY_ENGINE_ARTWORK={hero:['live-action-realism-v2.png','cinematic-cgi-v2.png','2d-animation-v1.png','documentary-realism-v2.png','3d-animation-v2.png','artistic-illustration-v2.png','custom-visual-style-v2.png'].map(artworkFile),original:['2d-animation-v1.png','artistic-illustration-v2.png'].map(artworkFile),product:['commercial-cinematic-v1.png','commercial-cinematic-02-v4.png'].map(artworkFile),image:['cinematic-cgi-v2.png','cinematic-cgi-v1.png'].map(artworkFile),fashion:[artworkFile('commercial-cinematic-v2.png')],discovery:[artworkFile('custom-visual-style-v2.png')],documentary:[artworkFile('documentary-realism-v2.png')]};
