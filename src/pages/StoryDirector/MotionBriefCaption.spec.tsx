import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {MotionBriefCaption} from './MotionBriefCaption';
test('all shot states render alongside the Motion Brief caption in one row',()=>{for(const status of ['Approved','Ready to review','Generating','Failed']){const html=renderToStaticMarkup(<MotionBriefCaption status={status}/>);assert.match(html,/pw-brief-label/);assert.match(html,/pw-brief-caption/);assert.match(html,/pw-brief-status/);assert.ok(html.includes('MOTION BRIEF'));assert.ok(html.includes(status));assert.ok(html.indexOf('MOTION BRIEF')<html.indexOf(status));}});
