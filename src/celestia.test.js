import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildCelestia, createCelestiaOrb } from './celestia.js';
import { DEFAULT_CELESTIA_PROFILE, normalizeCelestiaProfile } from './celestia-profile.js';

test('Celestia is a separate connected 3D paradise with six walkable zones', () => {
  const world = buildCelestia(THREE);
  assert.equal(world.scene.name, 'Celestia â€” The Heavenly Birthday Paradise');
  assert.equal(world.islands.length, 6);
  assert.ok(world.scene.getObjectByName('Celestia layered blue pastel sky') instanceof THREE.Mesh);
  assert.equal(world.scene.getObjectByName('Celestia monumental gateway'), undefined);
  assert.equal(world.scene.getObjectByName('Celestia celebration palace'), undefined);
  assert.equal(world.scene.getObjectByName('Celestia return gateway'), undefined);
  assert.ok(world.scene.getObjectByName('Birthday Celebration Plaza') instanceof THREE.Group);
  assert.ok(world.scene.getObjectByName('Interactive three-tier birthday cake') instanceof THREE.Group);
  assert.ok(world.scene.getObjectByName('Interactive Celestia wish star') instanceof THREE.Mesh);
  assert.ok(world.scene.getObjectByName('Interactive crystal memory orb') instanceof THREE.Mesh);
  assert.ok(world.cloudCount >= 24);
  assert.ok(world.treeCount >= 12);
  assert.equal(world.wishStarCount, 7);
  assert.equal(world.memoryCount, 5);
  for (const [x, z] of [[0, 30], [0, 0], [0, -35], [0, -73], [-18, -98], [20, -102]]) assert.equal(world.collides(x, z), false, `walkable zone at ${x},${z}`);
  assert.equal(world.collides(80, 0), true);
  assert.equal(world.collides(0, 4), false, 'the gate bridge is walkable between the entrance and garden islands');
  assert.equal(world.collides(0, -20), false, 'the garden bridge is walkable between the garden and palace islands');
  world.update(1 / 60, 1.2, new THREE.Vector3(0, 0, 30));
});

test('wish stars, memory orbs and cake ceremony use editable birthday details', () => {
  const world = buildCelestia(THREE), profile = normalizeCelestiaProfile({ name: 'Mira', greeting: 'You make the world brighter.', wish: 'May your dreams take flight.', memories: ['A shining day.'], wishes: ['Joy and wonder.'] });
  world.setProfile(profile);
  assert.equal(world.profile.value.name, 'Mira');
  const cakeMessage = world.interact(new THREE.Vector3(0, 0, -73), profile);
  assert.equal(cakeMessage.kind, 'cake');
  assert.match(cakeMessage.label, /Mira/);
  assert.equal(world.ceremony(), 'ready');
  assert.match(world.activateWish(profile).label, /May your dreams take flight/);
  assert.equal(world.ceremony(), 'wished');
  const star = world.scene.getObjectByName('Interactive Celestia wish star');
  const wishMessage = world.interact(new THREE.Vector3(star.position.x, 0, star.position.z), profile);
  assert.equal(wishMessage.kind, 'wish');
  assert.equal(wishMessage.label, 'Joy and wonder.');
  const memory = world.scene.getObjectByName('Interactive crystal memory orb');
  assert.equal(world.interact(new THREE.Vector3(memory.position.x, 0, memory.position.z), profile).label, 'A shining day.');
  world.reset();
  assert.equal(world.ceremony(), 'idle');
});

test('Celestia has its own fourth interactive museum orb', () => {
  const museum = new THREE.Scene(), orb = createCelestiaOrb(THREE, museum);
  assert.equal(orb.group.name, 'Celestia birthday paradise destination orb');
  assert.deepEqual(orb.group.position.toArray(), [5.2, 3.2, -32.2]);
  assert.ok(orb.group.getObjectByName('Celestia golden orbit ring') instanceof THREE.Mesh);
  assert.ok(museum.getObjectByName('Celestia orb light spill') instanceof THREE.PointLight);
  orb.activate(); orb.update(1 / 60, .8, true);
  assert.ok(orb.core.material.emissiveIntensity > .75);
});

test('Celestia profile inputs are sanitized and default wish collections are stable', () => {
  const clean = normalizeCelestiaProfile({ name: ' <Ari> ', greeting: '', memories: ['First'], wishes: ['Bright days'] });
  assert.equal(clean.name, 'Ari');
  assert.equal(clean.greeting, DEFAULT_CELESTIA_PROFILE.greeting);
  assert.deepEqual(clean.memories, ['First', DEFAULT_CELESTIA_PROFILE.memories[1], DEFAULT_CELESTIA_PROFILE.memories[2]]);
  assert.deepEqual(clean.wishes, ['Bright days', DEFAULT_CELESTIA_PROFILE.wishes[1], DEFAULT_CELESTIA_PROFILE.wishes[2]]);
});
