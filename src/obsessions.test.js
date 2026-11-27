import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildObsessionGallery, createObsessionOrb } from './obsessions.js';

test('the fifth orb creates six explorable gallery sections with PDF photos and reusable stands', () => {
  const gallery = buildObsessionGallery(THREE);
  assert.equal(gallery.scene.name, 'Things I Am Obsessed With Photography Exhibition');
  assert.equal(gallery.sections.length, 6);
  assert.equal(gallery.photoDisplays.length, 27);
  assert.equal(new Set(gallery.photoDisplays.map(display => display.id)).size, 27);
  assert.ok(gallery.photoDisplays.every(display => display.group.visible && display.placeholder.visible));
  assert.ok(gallery.scene.getObjectByName('Grand entrance marble column') instanceof THREE.Mesh);
  assert.ok(gallery.scene.getObjectByName('High coffered exhibition ceiling') instanceof THREE.Mesh);
  assert.equal(gallery.photoDisplays.filter(display => display.photoSource).length, 27);
  assert.equal(gallery.photoDisplays.filter(display => !display.photoSource).length, 0, 'all 27 gallery stands are filled with the supplied photos');
  assert.ok(gallery.photoDisplays.every(display => display.placeholder.material.map === null), 'gallery has no stock or substituted photos in non-browser builds');
  assert.equal(gallery.collides(0, 60), false, 'entrance remains open and walkable');
  assert.equal(gallery.collides(0, 67), true, 'each stand has a collision area');
  assert.equal(gallery.collides(63, 0), true, 'the enlarged gallery has safe outer bounds');
  for (const z of [110, 50, 17, -35, -59, -90]) assert.equal(gallery.collides(0, z), false, `central aisle remains open at z=${z}`);
  const landscape = new THREE.Texture({ width: 1600, height: 900 });
  assert.equal(gallery.setPhoto('G1-01', landscape), true);
  assert.ok(gallery.photoDisplays[0].image instanceof THREE.Texture);
  assert.ok(Math.abs(gallery.photoDisplays[0].placeholder.geometry.parameters.width / gallery.photoDisplays[0].placeholder.geometry.parameters.height - 16 / 9) < .001, 'landscape images preserve their aspect ratio');
  assert.equal(gallery.setPhoto('unknown', new THREE.Texture()), false);
  gallery.photoDisplays[0].setImage(null);
  assert.equal(gallery.photoDisplays[0].image, null);
});

test('the new destination orb is an independent labeled Three.js orb', () => {
  const museum = new THREE.Scene(), orb = createObsessionOrb(THREE, museum);
  assert.equal(orb.group.name, 'Things I Am Obsessed With destination orb');
  assert.equal(orb.core.name, 'Things I Am Obsessed With orb core');
  assert.ok(museum.getObjectByName('3D inscription: THINGS I AM OBSESSED WITH'));
  orb.activate(); orb.update(1 / 60, .8, true);
  assert.ok(orb.core.material.emissiveIntensity > .72);
});
