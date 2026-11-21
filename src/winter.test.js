import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildWinterBallroom, createWinterOrb, moveCharactersBetweenScenes } from './winter.js';

test('the ballroom is a separate, named 3D environment with its own snow and architecture',()=>{
  const room=buildWinterBallroom(THREE);
  assert.equal(room.scene.name,'Enchanted Winter Ballroom');
  assert.ok(room.scene.getObjectByName('winter ballroom snowglass floor') instanceof THREE.Mesh);
  assert.ok(room.scene.getObjectByName('animated northern lights') instanceof THREE.Mesh);
  assert.ok(room.scene.getObjectByName('window glass') instanceof THREE.Mesh);
  assert.ok(room.scene.getObjectByName('faceted ice pillar') instanceof THREE.Mesh);
  assert.ok(room.scene.getObjectByName('continuous ballroom snowfall') instanceof THREE.Points);
  assert.equal(room.scene.getObjectByName('continuous ballroom snowfall').geometry.attributes.position.count,1700);
  room.update(1/60,.5);
});

test('ballroom collision volumes keep the visitor inside the hall and out of pillars and trees',()=>{
  const room=buildWinterBallroom(THREE);
  assert.equal(room.collides(0,12),false);
  assert.equal(room.collides(40,0),true);
  assert.equal(room.collides(24,-18),true);
  assert.equal(room.collides(-26,-23),true);
});

test('the museum destination orb is a real animated object with its own snowflake points',()=>{
  const parent=new THREE.Scene(),destination=createWinterOrb(THREE,parent,{x:5,y:3.2,z:12});
  assert.equal(destination.orb.name,'Let’s Do One More Trend');
  assert.ok(parent.getObjectByName('Winter ballroom destination orb'));
  assert.equal(destination.group.children.find(child=>child instanceof THREE.Points).geometry.attributes.position.count,92);
  destination.update(1/60,1.2,true);
});

test('the same visitor and guide groups can enter the ballroom and return to the museum intact',()=>{
  const museum=new THREE.Scene(),ballroom=buildWinterBallroom(THREE).scene;
  const visitor={root:new THREE.Group(),isVisitor:true},guide={root:new THREE.Group(),isVisitor:false};
  visitor.root.name='Female visitor';guide.root.name='Male museum guide';
  museum.add(visitor.root,guide.root);visitor.root.position.set(4,0,8);guide.root.position.set(5,0,8);
  const visitorMuseumPose={x:visitor.root.position.x,y:visitor.root.position.y,z:visitor.root.position.z,yaw:visitor.root.rotation.y};
  const guideMuseumPose={x:guide.root.position.x,y:guide.root.position.y,z:guide.root.position.z,yaw:guide.root.rotation.y};
  moveCharactersBetweenScenes(museum,ballroom,[visitor,guide],[{x:-1,y:0,z:14,yaw:0},{x:1,y:0,z:9,yaw:Math.PI}]);
  assert.equal(visitor.root.parent,ballroom);assert.equal(guide.root.parent,ballroom);assert.equal(visitor.root.position.z,14);assert.equal(guide.root.position.z,9);
  moveCharactersBetweenScenes(ballroom,museum,[visitor,guide],[visitorMuseumPose,guideMuseumPose]);
  assert.equal(visitor.root.parent,museum);assert.equal(guide.root.parent,museum);assert.equal(visitor.root.position.x,4);assert.equal(guide.root.position.x,5);
});
