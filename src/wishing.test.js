import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildWishingUniverse, createWishOrb } from './wishing.js';

test('the wishing universe is a separate navigable 3D environment with aurora, stars and magnetic field lines', () => {
  const room = buildWishingUniverse(THREE);
  assert.equal(room.scene.name, '11:11 — Wishing Universe');
  assert.ok(room.scene.getObjectByName('polar cosmic ice floor') instanceof THREE.Mesh);
  assert.ok(room.scene.getObjectByName('animated aurora curtain') instanceof THREE.Mesh);
  assert.ok(room.scene.getObjectByName('3D inscription: 11:11'));
  assert.ok(room.scene.getObjectByName('polar magnetic globe') instanceof THREE.Mesh);
  assert.ok(room.scene.getObjectByName('visible magnetic field line') instanceof THREE.Mesh);
  assert.ok(room.scene.getObjectByName('flowing magnetic particles') instanceof THREE.Points);
  assert.ok(room.scene.getObjectByName('shooting star with luminous trail') instanceof THREE.Line);
  assert.equal(room.scene.children.filter(object => object.children?.some(child => child.name === 'shooting star with luminous trail')).length, 24);
  assert.ok(room.scene.getObjectByName('distant universe stars') instanceof THREE.Points);
  assert.equal(room.fieldLineCount, 15);
  assert.equal(room.starCount, 6800);
  assert.equal(room.collides(0, 15), false);
  assert.equal(room.collides(80, 15), true);
  room.update(1 / 60, 1.2);
  assert.ok(room.scene.children.filter(object => object.children?.some(child => child.name === 'shooting star with luminous trail' && child.parent.visible)).some(object => object.visible), 'shooting stars should be visible during the opening scene');
});

test('the 11:11 destination orb is distinct, interactive geometry with a star field and animation', () => {
  const museum = new THREE.Scene();
  const wish = createWishOrb(THREE, museum);
  assert.equal(wish.orb.name, '11:11 — Make Your Wish');
  assert.equal(wish.group.name, '11:11 Make Your Wish destination orb');
  assert.ok(museum.getObjectByName('11:11 Make Your Wish destination orb'));
  assert.equal(wish.group.children.find(child => child instanceof THREE.Points).geometry.attributes.position.count, 360);
  wish.update(1.4, true);
});
