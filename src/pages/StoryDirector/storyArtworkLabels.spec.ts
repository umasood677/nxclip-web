import {test} from 'node:test';
import assert from 'node:assert/strict';
import {savedArtworkLabel} from './storyArtworkLabels';

test('direction captions follow artwork identity when gallery and direction orders differ',()=>{
 const story={artwork_previews:[{contentId:'second',directionId:'b',directionTitle:'The Silent Confession',kind:'direction' as const},{contentId:'first',directionId:'a',directionTitle:'The Haunting Beacon',kind:'direction' as const}]};
 assert.equal(savedArtworkLabel(story,'first'),'The Haunting Beacon');assert.equal(savedArtworkLabel(story,'second'),'The Silent Confession');
});
test('shared art retains both associations and shot fallbacks identify the actual shot',()=>{
 assert.equal(savedArtworkLabel({artwork_previews:[{contentId:'shared',directionId:'a',directionTitle:'Quiet',kind:'direction'},{contentId:'shared',directionId:'b',directionTitle:'Urgent',kind:'direction'}]},'shared'),'Quiet / Urgent');
 assert.equal(savedArtworkLabel({artwork_previews:[{contentId:'shot',directionId:'a',directionTitle:'Quiet',shotTitle:'The clue',kind:'shot'}]},'shot'),'Quiet · The clue');assert.equal(savedArtworkLabel({},'old-asset'),'Saved artwork');
});
