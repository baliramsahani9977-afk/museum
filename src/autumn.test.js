import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AUTUMN_MUSEUM_ORB_POSITION, buildAutumnReverie, createAutumnOrb } from './autumn.js';

test('Autumn Reverie is a wide 3D landscape with a blue-to-sunset sky, clouds and instanced foliage', () => {
  const room = buildAutumnReverie(THREE);
  assert.equal(room.scene.name, 'Autumn Reverie — The Blooming Horizon');
  assert.ok(room.scene.getObjectByName('blue daytime sky fading to a red golden sunset horizon') instanceof THREE.Mesh);
  assert.ok(room.scene.getObjectByName('floating cumulus cloud') instanceof THREE.Group);
  assert.ok(room.scene.getObjectByName('wide autumn meadow') instanceof THREE.Mesh);
  assert.ok(room.scene.getObjectByName('soft volumetric sun ray') instanceof THREE.Mesh);
  assert.ok(room.scene.getObjectByName('winding meadow path') instanceof THREE.Mesh);
  assert.ok(room.scene.getObjectByName('instanced tree trunks') instanceof THREE.InstancedMesh);
  assert.ok(room.scene.getObjectByName('clustered autumn foliage') instanceof THREE.InstancedMesh);
  assert.ok(room.scene.getObjectByName('wind-carried individual autumn leaves') instanceof THREE.InstancedMesh);
  assert.ok(room.scene.getObjectByName('flying meadow bird') instanceof THREE.Group);
  assert.ok(room.scene.getObjectByName('perched songbird') instanceof THREE.Group);
  assert.ok(room.scene.getObjectByName('flower-seeking butterfly') instanceof THREE.Group);
  assert.equal(room.treeCount, 58);
  assert.equal(room.cloudCount, 24);
  assert.equal(room.cloudLayerCount, 3);
  const cloudShadows = room.scene.getObjectByName('soft moving cloud shadows across the meadow');
  assert.ok(cloudShadows instanceof THREE.InstancedMesh);
  const shadowBefore = cloudShadows.instanceMatrix.array.slice(0, 16);
  assert.notDeepEqual(Array.from(cloudShadows.instanceMatrix.array.slice(0, 16)), Array.from(cloudShadows.instanceMatrix.array.slice(16, 32)));
  assert.equal(room.collides(0, 16), false);
  assert.equal(room.collides(140, 16), true);
  const nearbyDeer = room.getNearbyInteraction(new THREE.Vector3(-15, 0, -40));
  assert.equal(nearbyDeer.kind, 'deer');
  assert.equal(room.interact(new THREE.Vector3(-15, 0, -40)).kind, 'deer');
  assert.ok(room.getNearestBirdDistance(new THREE.Vector3(0, 0, 0)) > 0);
  assert.ok(Number.isFinite(room.getNearestWildlifeDistance(new THREE.Vector3(0, 0, 0))));
  const leaves = room.scene.getObjectByName('wind-carried individual autumn leaves');
  const before = leaves.instanceMatrix.array.slice(0, 16);
  room.update(1 / 60, 2.3, new THREE.Vector3(-15, 0, -40));
  assert.notDeepEqual(Array.from(leaves.instanceMatrix.array.slice(0, 16)), Array.from(before));
  assert.notDeepEqual(Array.from(cloudShadows.instanceMatrix.array.slice(0, 16)), Array.from(shadowBefore));
  const songbird = room.scene.getObjectByName('perched songbird'), perchY = songbird.position.y;
  room.update(.5, 2.8, new THREE.Vector3(songbird.position.x, 0, songbird.position.z));
  assert.ok(songbird.position.y > perchY, 'a close visitor should cause a perched bird to take off smoothly');
  const tree = room.scene.getObjectByName('swaying autumn tree');
  assert.equal(room.interact(tree.position).kind, 'tree');
  room.update(.2, 3, tree.position);
  const flyer = room.scene.getObjectByName('flying meadow bird'), flyerBefore = flyer.position.clone();
  room.update(.2, 3.2, new THREE.Vector3(flyer.position.x, 0, flyer.position.z));
  assert.ok(flyer.position.distanceTo(flyerBefore) < 4, 'approached birds should steer away without teleporting');
  const rabbit = room.scene.getObjectByName('meadow rabbit'), rabbitHome = rabbit.position.clone();
  for (let i = 0; i < 80; i++) room.update(.1, 3.4 + i * .1, rabbit.position.clone());
  assert.ok(rabbit.position.distanceTo(rabbitHome) <= 2.21, 'a startled rabbit stays close to its meadow area');
  room.setReducedEffects(true);
  assert.equal(leaves.count, Math.floor(room.leafCount * .42));
});

test('the guided autumn pair has a continuous, collision-free world-space route', () => {
  const room = buildAutumnReverie(THREE);
  assert.ok(room.pathLength > 90);
  const midpoint = room.getPathFrame(.5).point;
  for (let i = 0; i < 32; i++) {
    const angle = i / 32 * Math.PI * 2;
    assert.equal(room.collides(midpoint.x + Math.cos(angle) * 7.2, midpoint.z + Math.sin(angle) * 7.2, .55), false, `cinematic orbit collision at angle ${i}`);
  }
  let previous = null;
  for (let t = .035; t <= .981; t += .02) {
    const { point, tangent, normal } = room.getPathFrame(t);
    assert.ok(point.isVector3 && tangent.isVector3 && normal.isVector3);
    assert.ok(Math.abs(tangent.length() - 1) < 1e-5);
    assert.ok(Math.abs(normal.length() - 1) < 1e-5);
    assert.ok(Math.abs(tangent.dot(normal)) < 1e-5);
    for (const side of [-.52, .52]) assert.equal(room.collides(point.x + normal.x * side, point.z + normal.z * side), false, `pair path collision at t=${t.toFixed(2)}`);
    if (previous) assert.ok(point.distanceTo(previous) < 3, `path discontinuity at t=${t.toFixed(2)}`);
    previous = point;
  }
});

test('the Autumn Reverie orb is an interactive 3D object with a warm aura and animated leaves', () => {
  const museum = new THREE.Scene(), orb = createAutumnOrb(THREE, museum);
  assert.deepEqual(orb.group.position.toArray(), [-5.2, 3.2, -32.2]);
  assert.ok(orb.group.position.distanceTo(new THREE.Vector3(-5.2, 3.2, 12.2)) > 3.2, 'Autumn remains separated from the original Wish Orb');
  assert.ok(Math.hypot(orb.group.position.x, orb.group.position.z - 16) > 3.2, 'the Autumn prompt is not already active at the museum start position');
  assert.equal(orb.core.name, 'A Moment Together');
  assert.equal(orb.group.name, 'Autumn Reverie destination orb');
  assert.ok(orb.group.getObjectByName('3D inscription: A Moment Together') instanceof THREE.Mesh);
  assert.ok(orb.group.getObjectByName('autumn horizon orb light spill') instanceof THREE.PointLight);
  orb.activate(); orb.update(1 / 60, .4, true);
  assert.ok(orb.core.material.emissiveIntensity > .9);
});
