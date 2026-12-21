import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {VoiceSelectOptions} from './VoiceSelectOptions';
test('shows 24 distinct speaker choices and preserves an exact saved legacy value',()=>{
 const html=renderToStaticMarkup(<select value="en-US-Neural2-F" onChange={()=>{}}><VoiceSelectOptions value="en-US-Neural2-F"/></select>);
 assert.equal((html.match(/<option /g)??[]).length,25);assert.match(html,/Female voices/);assert.match(html,/Male voices/);assert.match(html,/value="en-US-Neural2-F" selected=""/);
});
test('does not advertise Standard-only voices as usable with Premium synthesis',()=>{
 const html=renderToStaticMarkup(<select value="clear-female" onChange={()=>{}}><VoiceSelectOptions value="clear-female" quality="premium"/></select>);
 assert.match(html,/<option value="calm-female" disabled="">/);assert.match(html,/Standard only/);assert.match(html,/<option value="clear-female" selected="">/);
});
