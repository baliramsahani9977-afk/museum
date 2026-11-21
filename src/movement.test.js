import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraRelativeDirection, controlledStepXZ, resolveCollisionStep, shortestYawDelta, stepTowardXZ, yawForDirection } from './movement.js';

const close=(actual,expected,tolerance=1e-6)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} is not within ${tolerance} of ${expected}`);

function walkTo(start,yaw,destination,speed=3,dt=1/60,collides=()=>false){
  let position={...start},turns=0,moves=0,time=0;
  for(let i=0;i<6000;i++){
    const step=stepTowardXZ(position,yaw,destination,speed,dt);
    yaw=step.yaw;position={x:step.x,z:step.z};time+=dt;
    if(step.moving&&collides(position.x,position.z))assert.fail(`collision at ${JSON.stringify(position)}`);
    if(step.turning)turns++;
    if(step.moving)moves++;
    if(step.arrived)return {position,yaw,time,turns,moves};
  }
  assert.fail(`did not reach destination ${JSON.stringify(destination)}`);
}

test('camera-relative forward, backward, left, right, and diagonal inputs use normalized world directions',()=>{
  const f=cameraRelativeDirection(0,1,0),b=cameraRelativeDirection(0,-1,0),l=cameraRelativeDirection(0,0,-1),r=cameraRelativeDirection(0,0,1),d=cameraRelativeDirection(0,1,1);
  close(f.x,0);close(f.z,-1);close(b.x,0);close(b.z,1);close(l.x,-1);close(l.z,0);close(r.x,1);close(r.z,0);close(Math.hypot(d.x,d.z),1);close(d.x,Math.SQRT1_2);close(d.z,-Math.SQRT1_2);
  const turned=cameraRelativeDirection(-Math.PI/2,1,0);close(turned.x,1);close(turned.z,0);
});

test('camera-relative controls stay aligned with screen forward and screen right at every camera yaw',()=>{
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2,.73,-1.12]){
    const forward=cameraRelativeDirection(yaw,1,0),right=cameraRelativeDirection(yaw,0,1);
    close(forward.x,-Math.sin(yaw));close(forward.z,-Math.cos(yaw));
    close(right.x,Math.cos(yaw));close(right.z,-Math.sin(yaw));
    close(forward.x*right.x+forward.z*right.z,0);
    close(Math.hypot(forward.x,forward.z),1);close(Math.hypot(right.x,right.z),1);
  }
});

test('Three.js rotation maps the model local -Z axis to the direction of travel without a 180 degree reversal',()=>{
  for(const [dx,dz] of [[0,-1],[0,1],[-1,0],[1,0],[1,-1]]){
    const yaw=yawForDirection(dx,dz),length=Math.hypot(dx,dz),forward={x:-Math.sin(yaw),z:-Math.cos(yaw)};
    close(forward.x,dx/length);close(forward.z,dz/length);
  }
});

test('keyboard forward, reverse, and strafing turn the avatar toward its actual accepted travel direction',()=>{
  for(const [forward,strafe] of [[1,0],[-1,0],[0,-1],[0,1],[1,1]]){
    let p={x:0,z:0},yaw=0,moved=0;
    for(let i=0;i<180;i++){
      const step=controlledStepXZ(p,yaw,0,forward,strafe,3,1/60,()=>true);
      p={x:step.x,z:step.z};yaw=step.yaw;
      if(step.moving){
        moved+=step.distance;
        const travel={x:-step.distance*Math.sin(yaw),z:-step.distance*Math.cos(yaw)};
        const intended=cameraRelativeDirection(0,forward,strafe);
        close(travel.x/step.distance,intended.x,.061);close(travel.z/step.distance,intended.z,.061);
      }
    }
    assert.ok(moved>1,`input ${forward},${strafe} should travel after turning`);
  }
});

test('turning is rate-limited and unobstructed movement steps keep the requested speed',()=>{
  const target=yawForDirection(0,1),next=stepTowardXZ({x:0,z:0},0,{x:0,z:5},2,1/60);
  assert.ok(Math.abs(shortestYawDelta(0,next.yaw))<=6/60+1e-9);
  let p={x:0,z:0},yaw=0;const dt=1/60;
  for(let i=0;i<60;i++){
    const step=controlledStepXZ(p,yaw,0,1,0,3,dt,()=>true);p={x:step.x,z:step.z};yaw=step.yaw;
    if(step.moving)close(step.distance/dt,3,1e-8);
  }
  assert.ok(p.z< -2.8);close(Math.abs(shortestYawDelta(target,Math.PI)),0);
});

test('a destination behind the character turns in place before moving forward and does not overshoot',()=>{
  const result=walkTo({x:0,z:0},0,{x:0,z:5},2);
  close(result.position.x,0);close(result.position.z,5);close(Math.abs(shortestYawDelta(result.yaw,Math.PI)),0,1e-6);
  assert.ok(result.turns>0);assert.ok(result.moves>0);
});

test('unobstructed destinations in each cardinal and diagonal direction use straight constant-speed steps',()=>{
  for(const destination of [{x:0,z:-4},{x:0,z:4},{x:-4,z:0},{x:4,z:0},{x:3,z:-4}]){
    const result=walkTo({x:0,z:0},0,destination,2);
    close(result.position.x,destination.x);close(result.position.z,destination.z);
    assert.ok(result.moves>0);
  }
});

test('collision correction slides along a blocked exhibit plinth without pushing away from the requested direction',()=>{
  const center={x:22,z:12},extent=1.88;
  const collides=(x,z)=>Math.abs(x-center.x)<extent&&Math.abs(z-center.z)<extent;
  let p={x:20.05,z:12};
  const blocked=resolveCollisionStep(p,.1,0,(x,z)=>!collides(x,z));
  close(blocked.dx,0);close(blocked.dz,0);
  p={x:20.05,z:13.95};
  const slide=resolveCollisionStep(p,.1,-.1,(x,z)=>!collides(x,z));
  close(slide.dx,.1);close(slide.dz,0);assert.equal(collides(slide.x,slide.z),false);
  p={x:19.9,z:9.8};
  const clear=resolveCollisionStep(p,.1,0,(x,z)=>!collides(x,z));
  close(clear.dx,.1);close(clear.dz,0);
});

test('the controlled character can steer around an exhibit plinth without clipping or being pushed through it',()=>{
  const center={x:22,z:12},extent=1.88;
  const collides=(x,z)=>Math.abs(x-center.x)<extent&&Math.abs(z-center.z)<extent;
  let p={x:18.5,z:12},yaw=0;const dt=1/60;
  for(let i=0;i<120;i++){
    const step=controlledStepXZ(p,yaw,-Math.PI/2,0,-1,2,dt,(x,z)=>!collides(x,z));p={x:step.x,z:step.z};yaw=step.yaw;assert.equal(collides(p.x,p.z),false);
  }
  for(let i=0;i<240;i++){
    const step=controlledStepXZ(p,yaw,-Math.PI/2,1,0,2,dt,(x,z)=>!collides(x,z));p={x:step.x,z:step.z};yaw=step.yaw;assert.equal(collides(p.x,p.z),false);
  }
  assert.ok(p.x>22&&p.z<10.12,`expected to pass around the plinth, got ${JSON.stringify(p)}`);
});

test('the guided-tour exhibit stop is reachable through the existing hall without intersecting columns or plinths',()=>{
  const solids=[[-27,-34],[-13.5,-34],[13.5,-34],[27,-34],[-27,-14],[-13.5,-14],[13.5,-14],[27,-14],[-27,6],[-13.5,6],[13.5,6],[27,6],[-27,26],[-13.5,26],[13.5,26],[27,26],[-22,-20],[22,-20],[-22,12],[22,12]];
  const radius=(x,z)=>solids.some(([ox,oz])=>Math.abs(x-ox)<1.38&&Math.abs(z-oz)<1.38);
  const result=walkTo({x:17,z:13},Math.PI/2,{x:19,z:9},2,1/60,radius);
  close(result.position.x,19);close(result.position.z,9);
});

test('the guide can reach the opening greeting position directly from his spawn point',()=>{
  const result=walkTo({x:0,z:7.5},Math.PI,{x:0,z:13.1},1.55,1/60,(x,z)=>Math.abs(x)>33.5||Math.abs(z)>47);
  close(result.position.x,0);close(result.position.z,13.1);
});
