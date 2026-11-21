const shellVertexShader = `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec3 vLocalPosition;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -mvPosition.xyz;
    vLocalPosition = position;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const shellFragmentShader = `
  uniform vec3 uColor;
  uniform vec3 uAccent;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uActivation;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec3 vLocalPosition;
  void main() {
    float viewEdge = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.35);
    float flow = 0.78 + 0.12 * sin(vLocalPosition.x * 5.2 + uTime * 0.38)
                       + 0.10 * sin(vLocalPosition.y * 6.4 - uTime * 0.27 + vLocalPosition.z * 2.0);
    float heightMix = smoothstep(-0.75, 0.8, vLocalPosition.y + 0.22 * sin(uTime * 0.24));
    vec3 color = mix(uColor, uAccent, heightMix * 0.72);
    float alpha = (0.018 + viewEdge * 0.13) * flow * uOpacity * (1.0 + uActivation * 1.35);
    gl_FragColor = vec4(color * (0.42 + viewEdge * 1.3) * (1.0 + uActivation), alpha);
  }
`;

const beamVertexShader = `
  varying vec3 vLocalPosition;
  void main() {
    vLocalPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const beamFragmentShader = `
  uniform vec3 uColor;
  uniform float uLength;
  uniform float uRadius;
  uniform float uOpacity;
  varying vec3 vLocalPosition;
  void main() {
    float along = clamp((vLocalPosition.y + uLength * 0.5) / uLength, 0.0, 1.0);
    float beamRadius = max(0.025, (1.0 - along) * uRadius);
    float radial = length(vLocalPosition.xz) / beamRadius;
    float edge = 1.0 - smoothstep(0.22, 1.0, radial);
    float ends = smoothstep(0.0, 0.14, along) * (1.0 - smoothstep(0.73, 1.0, along));
    float wisps = 0.78 + 0.22 * sin(vLocalPosition.x * 3.0 + vLocalPosition.z * 1.8);
    float alpha = edge * ends * wisps * uOpacity;
    gl_FragColor = vec4(uColor * 1.5, alpha);
  }
`;

// A reusable 3D aura: layered volumetric-looking shells, local real lights,
// animated dust and restrained expanding energy waves. No post-processing required.
export function createAura(THREE, parent, options = {}) {
  const {
    name = 'celestial aura', color = '#a78aff', accent = '#d9d3ff', radius = 1,
    intensity = 14, distance = 12, decay = 2, particles = 48,
    beam = false, beamLength = 12, beamDirection = 1, reducedEffects = false,
  } = options;
  const root = new THREE.Group(); root.name = `${name} aura rig`; parent.add(root);
  const baseColor = new THREE.Color(color), accentColor = new THREE.Color(accent);
  const shells = [];
  for (const [scale, opacity] of [[1.32, .8], [1.82, .52]]) {
    const material = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: baseColor }, uAccent: { value: accentColor }, uTime: { value: 0 }, uOpacity: { value: opacity }, uActivation: { value: 0 } },
      vertexShader: shellVertexShader, fragmentShader: shellFragmentShader,
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(radius * scale, 24, 18), material);
    shell.name = `${name} soft aura shell`; shell.renderOrder = 2; root.add(shell); shells.push(material);
  }

  const light = new THREE.PointLight(baseColor, intensity, distance, decay);
  light.name = `${name} light spill`; root.add(light);
  const ringMaterial = new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: .17, depthWrite: false, blending: THREE.AdditiveBlending });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.14, Math.max(.012, radius * .018), 6, 56), ringMaterial);
  ring.name = `${name} slow energy ring`; ring.rotation.x = Math.PI / 2.7; root.add(ring);
  const waves = [];
  for (let i = 0; i < 2; i++) {
    const material = new THREE.MeshBasicMaterial({ color: baseColor, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const wave = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.02, Math.max(.009, radius * .012), 5, 48), material);
    wave.name = `${name} expanding energy wave`; wave.rotation.x = Math.PI / 2; root.add(wave); waves.push(wave);
  }

  const particleCount = Math.max(0, Math.round(particles * (reducedEffects ? .45 : 1)));
  const particlePositions = new Float32Array(particleCount * 3), phases = new Float32Array(particleCount), orbitRadii = new Float32Array(particleCount), heights = new Float32Array(particleCount);
  for (let i = 0; i < particleCount; i++) {
    phases[i] = Math.random() * Math.PI * 2; orbitRadii[i] = radius * (1.12 + Math.random() * .82); heights[i] = (Math.random() - .5) * radius * 2.1;
  }
  const particleGeometry = new THREE.BufferGeometry(); particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  let activeParticleCount = particleCount;
  const particleMaterial = new THREE.PointsMaterial({ color: accentColor, size: Math.max(.035, radius * .052), sizeAttenuation: true, transparent: true, opacity: .78, depthWrite: false, blending: THREE.AdditiveBlending });
  const dust = new THREE.Points(particleGeometry, particleMaterial); dust.name = `${name} drifting aura particles`; root.add(dust);

  let beamMesh = null, spot = null;
  if (beam) {
    const beamMaterial = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: baseColor }, uLength: { value: beamLength }, uRadius: { value: radius * 1.25 }, uOpacity: { value: .09 } },
      vertexShader: beamVertexShader, fragmentShader: beamFragmentShader,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    beamMesh = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.25, beamLength, 28, 1, true), beamMaterial);
    beamMesh.name = `${name} soft volumetric beam`; beamMesh.rotation.x = beamDirection > 0 ? -Math.PI / 2 : Math.PI / 2; beamMesh.position.z = beamLength * .5 * beamDirection; root.add(beamMesh);
    const target = new THREE.Object3D(); target.position.set(0, 0, beamLength * beamDirection); root.add(target);
    spot = new THREE.SpotLight(baseColor, intensity * .85, beamLength * 1.8, .48, .8, decay);
    spot.name = `${name} atmospheric spotlight`; spot.position.set(0, 0, .25 * beamDirection); spot.target = target; root.add(spot);
  }

  let activation = 0, activationAge = 0, active = false, lowEffects = reducedEffects;
  function activate() { activation = 0; activationAge = 0; active = true; }
  function setReducedEffects(value) {
    lowEffects = Boolean(value); dust.visible = !lowEffects;
    activeParticleCount = lowEffects ? 0 : particleCount;
    particleGeometry.setDrawRange(0, activeParticleCount);
  }
  function update(dt, time) {
    if (active) {
      activationAge += dt; activation = Math.min(1, activationAge / (lowEffects ? 1.8 : 1.25));
      if (activation >= 1) active = false;
    } else activation = Math.max(0, activation - dt * .72);
    const breath = 0.92 + Math.sin(time * .73 + radius) * (lowEffects ? .035 : .085);
    const glow = breath + activation * 1.4;
    for (const material of shells) { material.uniforms.uTime.value = time; material.uniforms.uActivation.value = activation; }
    light.intensity = intensity * glow;
    ring.rotation.y = time * .115; ring.rotation.z = Math.sin(time * .19) * .16;
    ring.material.opacity = (lowEffects ? .11 : .16) + activation * .28 + Math.sin(time * .48) * .025;
    for (let i = 0; i < waves.length; i++) {
      const phase = (time * (lowEffects ? .13 : .2) + i * .5 + activation * .45) % 1;
      waves[i].scale.setScalar(.82 + phase * 1.5);
      waves[i].material.opacity = (1 - phase) * (active ? .11 + activation * .2 : .04);
    }
    const positions = particleGeometry.attributes.position;
    for (let i = 0; i < activeParticleCount; i++) {
      const angle = phases[i] + time * (.24 + (i % 7) * .012) + activation * .8;
      const r = orbitRadii[i] * (1 - activation * .24) * (1 + .045 * Math.sin(time * .47 + phases[i]));
      positions.array[i * 3] = Math.cos(angle) * r;
      positions.array[i * 3 + 1] = heights[i] + Math.sin(angle * .7 + phases[i]) * radius * .11;
      positions.array[i * 3 + 2] = Math.sin(angle) * r;
    }
    positions.needsUpdate = true;
    particleMaterial.opacity = (lowEffects ? .48 : .68) + activation * .26;
    if (beamMesh) {
      beamMesh.material.uniforms.uOpacity.value = (lowEffects ? .045 : .075) + activation * .2;
      spot.intensity = intensity * .85 * (breath + activation * 1.7);
    }
  }
  setReducedEffects(lowEffects);
  return { root, light, activate, update, setReducedEffects, get activation() { return activation; } };
}
