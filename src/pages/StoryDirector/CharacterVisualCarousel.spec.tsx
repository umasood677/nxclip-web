import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CharacterVisualCarousel} from './CharacterVisualCarousel';
test('renders stable separate slide layers and explicitly scoped navigation controls',()=>{
 const html=renderToStaticMarkup(<CharacterVisualCarousel name="Actor" slides={[{key:'face',label:'Facial reference'},{key:'look',label:'Appearance 1'}]} enabled renderImage={slide=><span>{slide.label} image</span>} renderActions={slide=><button>Review {slide.label}</button>}/>);
 assert.match(html,/Actor character visuals/);assert.match(html,/Show Appearance 1/);assert.match(html,/Pause character rotation/);assert.match(html,/aria-hidden="true"/);assert.match(html,/inert=""/);assert.match(html,/vf-carousel-stage/);assert.match(html,/Review Facial reference/);assert.doesNotMatch(html,/Review Appearance 1/);
});
