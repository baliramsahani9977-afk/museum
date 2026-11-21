export function spatialAttenuation(distance, range = 24) {
  const normalized = Math.max(0, distance) / Math.max(.001, range);
  return 1 / (1 + normalized * normalized);
}

export function createAutumnAmbience({ AudioContextCtor = globalThis.AudioContext || globalThis.webkitAudioContext } = {}) {
  let context = null, master = null, windGain = null, rustleGain = null, birdGain = null, noiseSource = null, timer = 0, nextBird = 3;
  let volume = .58, muted = false, started = false;
  const available = Boolean(AudioContextCtor);

  function setMuted(value) {
    muted = Boolean(value); master?.gain.setTargetAtTime(muted ? 0 : volume, context?.currentTime || 0, .18); return muted;
  }
  function setVolume(value) {
    volume = Math.max(0, Math.min(1, Number(value) || 0)); master?.gain.setTargetAtTime(muted ? 0 : volume, context?.currentTime || 0, .14);
  }
  async function start() {
    if (!available) return false;
    try {
      if (!context) {
        context = new AudioContextCtor(); master = context.createGain(); master.gain.value = muted ? 0 : volume; master.connect(context.destination);
        windGain = context.createGain(); windGain.gain.value = .14; windGain.connect(master);
        const lowpass = context.createBiquadFilter(); lowpass.type = 'lowpass'; lowpass.frequency.value = 480; lowpass.Q.value = .35; lowpass.connect(windGain);
        rustleGain = context.createGain(); rustleGain.gain.value = .025; rustleGain.connect(master);
        const leafFilter = context.createBiquadFilter(); leafFilter.type = 'highpass'; leafFilter.frequency.value = 850; leafFilter.Q.value = .6; leafFilter.connect(rustleGain);
        const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate), data = buffer.getChannelData(0); let brown = 0;
        for (let i = 0; i < data.length; i++) { const white = Math.random() * 2 - 1; brown = (brown + .018 * white) / 1.018; data[i] = brown * 3.4; }
        noiseSource = context.createBufferSource(); noiseSource.buffer = buffer; noiseSource.loop = true; noiseSource.connect(lowpass); noiseSource.connect(leafFilter); noiseSource.start();
        birdGain = context.createGain(); birdGain.gain.value = 1; birdGain.connect(master);
      }
      await context.resume(); started = true; return true;
    } catch { return false; }
  }
  function playBirdCall(distance) {
    if (!started || muted || volume < .01) return;
    const now = context.currentTime, gain = context.createGain(), oscillator = context.createOscillator(), filter = context.createBiquadFilter();
    const level = .085 * spatialAttenuation(distance, 32);
    oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(2100 + Math.random() * 500, now); oscillator.frequency.exponentialRampToValueAtTime(1350 + Math.random() * 250, now + .19);
    filter.type = 'bandpass'; filter.frequency.value = 2300; filter.Q.value = 1.8;
    gain.gain.setValueAtTime(.0001, now); gain.gain.exponentialRampToValueAtTime(level, now + .035); gain.gain.exponentialRampToValueAtTime(.0001, now + .24);
    oscillator.connect(filter); filter.connect(gain); gain.connect(birdGain); oscillator.start(now); oscillator.stop(now + .26);
  }
  function update(dt, nearestBirdDistance = 80, windStrength = 0, nearestWildlifeDistance = 80) {
    if (!started || !context) return;
    const now = context.currentTime, gust = Math.max(0, Math.min(1, windStrength));
    windGain.gain.setTargetAtTime(.095 + gust * .11, now, .45);
    rustleGain.gain.setTargetAtTime((.008 + gust * .075) * spatialAttenuation(nearestWildlifeDistance, 22), now, .6);
    timer += dt;
    if (timer >= nextBird) { timer = 0; nextBird = 3.5 + Math.random() * 5.5; playBirdCall(nearestBirdDistance); }
  }
  function dispose() {
    if (!context) return;
    noiseSource?.stop(); context.close(); context = null; master = windGain = rustleGain = birdGain = noiseSource = null; started = false;
  }
  return { available, start, update, setMuted, setVolume, dispose, get muted() { return muted; }, get started() { return started; } };
}
