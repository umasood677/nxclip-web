import {register} from 'node:module';
// Server-rendered component tests inspect markup. CSS is bundled and checked by
// Vite/browser verification, rather than executed as JavaScript in Node.
register('./styles-loader.mjs',import.meta.url);
