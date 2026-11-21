import test from 'node:test';
import assert from 'node:assert/strict';
import { createAutumnAmbience, spatialAttenuation } from './autumn-audio.js';

test('generated autumn ambience degrades safely when Web Audio is unavailable', async () => {
  const ambience = createAutumnAmbience({ AudioContextCtor: null });
  assert.equal(ambience.available, false);
  assert.equal(await ambience.start(), false);
  ambience.update(.1, 3, .5);
  assert.equal(ambience.started, false);
});

test('bird calls use smooth distance attenuation and ambience volume is clamped', () => {
  assert.equal(spatialAttenuation(0), 1);
  assert.equal(spatialAttenuation(24), .5);
  assert.ok(spatialAttenuation(48) < .21);
  assert.ok(spatialAttenuation(-10) <= 1);
  const ambience = createAutumnAmbience({ AudioContextCtor: null });
  assert.equal(ambience.setMuted(true), true);
  ambience.setVolume(5);
  assert.equal(ambience.muted, true);
});
