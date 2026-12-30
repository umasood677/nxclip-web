import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {CinemaTransport} from './CinemaTransport';

test('cinema transport positions cuts by time, with accessible controls and protected actions',()=>{
 const noop=()=>{};
 const html=renderToStaticMarkup(<CinemaTransport items={[{startFrame:0},{startFrame:60},{startFrame:150}]} index={0} title="Opening" frame={120} total={600}
  time={frame=>String(frame/30)} status="Paused" playing={false} muted={false} fullscreen canPlay seek={noop} toggle={noop} toggleMute={noop}
  toggleFullscreen={noop} regenerate={noop} pending busy={false}/>);
 assert.match(html,/left:10%/);
 assert.match(html,/left:25%/);
 assert.match(html,/width:20%/);
 assert.match(html,/aria-valuetext="4 of 20"/);
 assert.match(html,/aria-label="Regenerate · Opening" disabled/);
 assert.match(html,/aria-label="Exit fullscreen"/);
 assert.doesNotMatch(html,/Approve animation/);
});
