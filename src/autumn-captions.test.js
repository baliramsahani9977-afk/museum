import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { captionAt, parseWebVtt } from './autumn-captions.js';

test('WebVTT captions parse timestamps and display the active cue only', () => {
  const cues = parseWebVtt(`WEBVTT\n\n00:00:01.000 --> 00:00:02.400\nGolden leaves drift\n\n00:00:02.400 --> 00:00:04.000\n<i>A soft melody</i>`);
  assert.equal(cues.length, 2);
  assert.equal(captionAt(cues, .5), '');
  assert.equal(captionAt(cues, 1.2), 'Golden leaves drift');
  assert.equal(captionAt(cues, 3), 'A soft melody');
  assert.equal(captionAt(cues, 4), '');
});

test('malformed and empty subtitle files do not produce invalid caption cues', () => {
  assert.deepEqual(parseWebVtt('not a subtitle file'), []);
  assert.equal(captionAt([], 1), '');
});

test('the permanent Autumn song file and its synchronized captions cover the lyric timeline', async () => {
  const audio = await stat(new URL('../public/audio/autumn-wanna-be-yours.mp3', import.meta.url));
  const vtt = await readFile(new URL('../public/audio/autumn-wanna-be-yours.vtt', import.meta.url), 'utf8');
  const cues = parseWebVtt(vtt);
  assert.ok(audio.size > 1_000_000);
  assert.ok(cues.length >= 35);
  assert.equal(cues[0].start, 17.87);
  assert.equal(cues.at(-1).text, 'I just wanna be yours');
  assert.ok(cues.at(-1).end < 184);
  assert.ok(cues.every((cue, index) => !index || cue.start >= cues[index - 1].end));
});
