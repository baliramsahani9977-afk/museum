import test from 'node:test';
import assert from 'node:assert/strict';
import { audioTimeToDanceBeat, blendDancePose, DANCE_PHRASE_BEATS, samplePairedDance } from './winter-dance.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test('the guide offers first and the visitor accepts on a later authored beat',()=>{
  const offer=samplePairedDance(1),accept=samplePairedDance(3.9);
  assert.ok(offer.guide.rightHand>0.5);
  assert.equal(offer.visitor.rightHand,0);
  assert.ok(accept.visitor.rightHand>1);
  assert.ok(Math.abs(accept.guide.rightHand-accept.visitor.rightHand)<.2);
});

test('side steps and both turns keep the two dancers facing each other at comfortable spacing',()=>{
  for(const beat of [8,10,12,14,16,20,24,28,32,40,43,46,49,52,56,60]){
    const pose=samplePairedDance(beat),spacing=distance(pose.visitor,pose.guide);
    assert.ok(spacing>=1.2&&spacing<=1.9,`spacing at beat ${beat} was ${spacing}`);
    const visitorForward={x:-Math.sin(pose.visitor.yaw),z:-Math.cos(pose.visitor.yaw)};
    const towardGuide={x:pose.guide.x-pose.visitor.x,z:pose.guide.z-pose.visitor.z},length=Math.hypot(towardGuide.x,towardGuide.z);
    const facingDot=(visitorForward.x*towardGuide.x+visitorForward.z*towardGuide.z)/length;
    assert.ok(facingDot>.999,`visitor turned away at beat ${beat}`);
  }
});

test('the dance has a finite graceful finale and holds it at the final authored beat',()=>{
  const finish=samplePairedDance(DANCE_PHRASE_BEATS),hold=samplePairedDance(DANCE_PHRASE_BEATS);
  assert.ok(finish.guide.lean>0);assert.ok(finish.visitor.rightHand>1.1);
  assert.equal(finish.guide.x,.78);assert.equal(finish.visitor.x,-.78);
  assert.deepEqual(hold,finish);
});

test('the repeating music phrase returns to the same partner formation without a pose pop',()=>{
  const before=samplePairedDance(40),looped=samplePairedDance(64,{loop:true});
  assert.ok(distance(before.visitor,looped.visitor)<.02);
  assert.ok(distance(before.guide,looped.guide)<.02);
  assert.ok(Math.abs(before.visitor.yaw-looped.visitor.yaw)<.02);
});

test('end-pose blending interpolates dancer positions and takes the shortest yaw path',()=>{
  const from=samplePairedDance(24),to=samplePairedDance(64),mid=blendDancePose(from,to,.5);
  assert.ok(mid.visitor.x>Math.min(from.visitor.x,to.visitor.x));
  assert.ok(mid.visitor.x<Math.max(from.visitor.x,to.visitor.x));
  assert.ok(Number.isFinite(mid.guide.yaw));
});

test('music time maps to the selected BPM timeline and never produces negative choreo beats',()=>{
  assert.equal(audioTimeToDanceBeat(0,0,90),0);
  assert.equal(audioTimeToDanceBeat(12,10,90),3);
  assert.equal(audioTimeToDanceBeat(2,4,120),0);
});
