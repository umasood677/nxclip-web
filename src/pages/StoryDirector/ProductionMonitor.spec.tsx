import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {ProductionMonitorBar} from './ProductionMonitor';

test('unproduced shots select source and disable animation comparison',()=>{
 const html=renderToStaticMarkup(<ProductionMonitorBar mode="animation" onMode={()=>{throw Error('Rendering must never execute');}} hasAnimation={false} scene={1} shot={2}/>);
 assert.match(html,/<button[^>]*aria-pressed="true"[^>]*>.*?Source<\/button>/);
 assert.match(html,/<button[^>]*disabled=""[^>]*aria-pressed="false"[^>]*>.*?Animation<\/button>/);
});
test('saved generated clips enable output comparison',()=>{
 const html=renderToStaticMarkup(<ProductionMonitorBar mode="animation" onMode={()=>{}} hasAnimation scene={1} shot={2}/>);
 assert.doesNotMatch(html,/disabled=/);assert.match(html,/aria-pressed="true" title="Review the saved animation"/);
});
