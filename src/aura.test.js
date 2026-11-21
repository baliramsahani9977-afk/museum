import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createAura } from './aura.js';

test('reusable aura combines soft 3D shells, nearby light, particles, waves and an optional beam', () => {
  const scene = new THREE.Scene();
  const aura = createAura(THREE, scene, { name: 'test portal', beam: true, particles: 24, radius: 2 });
  assert.equal(aura.root.children.filter(child => child.name === 'test portal soft aura shell').length, 2);
  assert.ok(aura.light instanceof THREE.PointLight);
  assert.ok(aura.root.getObjectByName('test portal atmospheric spotlight') instanceof THREE.SpotLight);
  assert.ok(aura.root.getObjectByName('test portal soft volumetric beam') instanceof THREE.Mesh);
  assert.ok(aura.root.getObjectByName('test portal drifting aura particles') instanceof THREE.Points);
  aura.activate(); aura.update(1 / 60, .3);
  assert.ok(aura.activation > 0);
  assert.ok(aura.light.intensity > 12);
  aura.setReducedEffects(true);
  assert.equal(aura.root.getObjectByName('test portal drifting aura particles').visible, false);
});
