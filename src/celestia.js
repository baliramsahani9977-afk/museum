import { createAura } from './aura.js';
import { DEFAULT_CELESTIA_PROFILE, normalizeCelestiaProfile } from './celestia-profile.js';

const CELESTIA_ORB_DEFAULT = Object.freeze({ x: 5.2, y: 3.2, z: -32.2 });

function makeLabel(THREE, title, subtitle, width, height) {
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (!canvas) return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ color: '#ffe4b4', transparent: true, opacity: 0, side: THREE.DoubleSide }));
  canvas.width = 1200; canvas.height = 320;
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 1200, 0);
  gradient.addColorStop(0, '#ffe6b4'); gradient.addColorStop(.5, '#fffdf6'); gradient.addColorStop(1, '#f3c9eb');
  context.textAlign = 'center'; context.textBaseline = 'middle'; context.shadowColor = '#ffd485'; context.shadowBlur = 26;
  context.fillStyle = gradient; context.font = '600 120px Georgia, serif'; context.fillText(title, 600, 120);
  context.shadowBlur = 10; context.fillStyle = '#fff1d9'; context.font = '42px Georgia, serif'; context.fillText(subtitle, 600, 232);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
}

function addMesh(THREE, parent, geometry, material, position, name, options = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(position[0], position[1], position[2]);
  mesh.castShadow = options.cast !== false; mesh.receiveShadow = options.receive !== false;
  if (options.rotation) mesh.rotation.set(...options.rotation);
  if (options.scale) mesh.scale.set(...options.scale);
  parent.add(mesh);
  return mesh;
}

function addPath(THREE, scene, points, width, material, name) {
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(point[0], .075, point[1])));
  const segments = Math.max(48, points.length * 28), positions = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, center = curve.getPointAt(t), tangent = curve.getTangentAt(t);
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    positions.push(center.x + normal.x * width / 2, center.y, center.z + normal.z * width / 2);
    positions.push(center.x - normal.x * width / 2, center.y, center.z - normal.z * width / 2);
    if (i < segments) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
  const path = new THREE.Mesh(geometry, material); path.name = name; path.receiveShadow = true; scene.add(path);
  return curve;
}

function addIsland(THREE, scene, x, z, radiusX, radiusZ, topMaterial, index) {
  const base = addMesh(THREE, scene, new THREE.SphereGeometry(1, 40, 24), new THREE.MeshStandardMaterial({ color: index % 2 ? '#d8d8d4' : '#e5ddd1', roughness: .88 }), [x, -2.6, z], `Celestia floating island ${index}`, { scale: [radiusX, 2.75, radiusZ] });
  const top = addMesh(THREE, scene, new THREE.CircleGeometry(1, 64), topMaterial, [x, .02, z], `Celestia walkable island top ${index}`, { rotation: [-Math.PI / 2, 0, 0], scale: [radiusX, radiusZ, 1], cast: false });
  const rim = addMesh(THREE, scene, new THREE.TorusGeometry(1, .055, 8, 96), new THREE.MeshStandardMaterial({ color: '#dfc58c', metalness: .55, roughness: .28, emissive: '#bd9b5e', emissiveIntensity: .12 }), [x, -1.0, z], `Celestia gold island rim ${index}`, { rotation: [Math.PI / 2, 0, 0], scale: [radiusX * .94, radiusZ * .94, 1] });
  return { base, top, rim, x, z, radiusX, radiusZ };
}

function addGate(THREE, scene, materials, z, obstacleList) {
  const gate = new THREE.Group(); gate.name = 'Celestia monumental gateway'; gate.position.z = z; scene.add(gate);
  for (const x of [-8.8, 8.8]) {
    const pier = addMesh(THREE, gate, new THREE.CylinderGeometry(.82, 1.1, 13, 16), materials.marble, [x, 6.5, 0], 'Celestia gate marble pier');
    const base = addMesh(THREE, gate, new THREE.CylinderGeometry(1.5, 1.65, 1.1, 20), materials.gold, [x, .55, 0], 'Celestia gate gilt plinth');
    const cap = addMesh(THREE, gate, new THREE.CylinderGeometry(1.35, 1, 1, 20), materials.gold, [x, 12.5, 0], 'Celestia gate capital');
    for (const object of [pier, base, cap]) object.castShadow = true;
    obstacleList.push({ x, z, r: 1.55 });
  }
  const archShape = new THREE.Shape(); archShape.moveTo(-8, 0); archShape.lineTo(-8, 8.8); archShape.quadraticCurveTo(0, 15.5, 8, 8.8); archShape.lineTo(8, 0); archShape.lineTo(-8, 0);
  const archGeometry = new THREE.ExtrudeGeometry(archShape, { depth: .95, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: .16, bevelThickness: .14 });
  const arch = addMesh(THREE, gate, archGeometry, materials.marble, [0, .7, -.45], 'Celestia sculpted marble arch'); arch.castShadow = true;
  const inner = new THREE.Shape(); inner.moveTo(-7.7, 0); inner.lineTo(-7.7, 8.7); inner.quadraticCurveTo(0, 14.6, 7.7, 8.7); inner.lineTo(7.7, 0);
  const trim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(-8, .8, -.98), new THREE.Vector3(-8, 9, -.98), new THREE.Vector3(-5, 13.3, -.98), new THREE.Vector3(0, 15, -.98), new THREE.Vector3(5, 13.3, -.98), new THREE.Vector3(8, 9, -.98), new THREE.Vector3(8, .8, -.98)
  ]), 72, .13, 10, false), materials.gold);
  trim.name = 'Celestia gateway golden arch inlay'; gate.add(trim);
  for (const x of [-5.5, 5.5]) {
    const crystal = addMesh(THREE, gate, new THREE.OctahedronGeometry(.72, 1), materials.crystal, [x, 10.4, -.8], 'Celestia gateway floating crystal');
    crystal.userData.floatPhase = x;
  }
  const aura = createAura(THREE, gate, { name: 'Celestia gateway aura', color: '#ffd889', accent: '#fff3d8', radius: 2.7, intensity: 20, distance: 24, particles: 40, beam: true, beamLength: 12, beamDirection: -1 });
  aura.root.position.set(0, 5.8, -.8);
  return { gate, aura };
}

function addPalace(THREE, scene, materials, obstacleList) {
  const palace = new THREE.Group(); palace.name = 'Celestia celebration palace'; scene.add(palace); palace.position.z = -38;
  addMesh(THREE, palace, new THREE.BoxGeometry(35, 1, 29), materials.marble, [0, .04, -1], 'Palace marble floor', { cast: false });
  addMesh(THREE, palace, new THREE.BoxGeometry(33, 9, 1.15), materials.marble, [0, 4.7, -14], 'Palace rear wall');
  for (const side of [-1, 1]) addMesh(THREE, palace, new THREE.BoxGeometry(1, 9, 26), materials.marble, [side * 16.1, 4.7, -1], 'Palace colonnade side wall');
  for (const x of [-13.2, -8.8, -4.4, 4.4, 8.8, 13.2]) {
    const column = addMesh(THREE, palace, new THREE.CylinderGeometry(.44, .68, 11.3, 18), materials.marble, [x, 5.7, 7], 'Palace fluted marble column');
    addMesh(THREE, palace, new THREE.CylinderGeometry(.95, .95, .55, 18), materials.gold, [x, 11.15, 7], 'Palace gold column capital');
    addMesh(THREE, palace, new THREE.CylinderGeometry(.9, .9, .62, 18), materials.gold, [x, .45, 7], 'Palace gold column base');
    column.castShadow = true;
    obstacleList.push({ x, z: -31, r: .92 });
  }
  for (const z of [-3, -9]) {
    const beam = addMesh(THREE, palace, new THREE.TorusGeometry(8.2, .34, 12, 48, Math.PI), materials.gold, [0, 8.3, z], 'Palace open marble arch');
    beam.rotation.z = Math.PI;
  }
  addMesh(THREE, palace, new THREE.BoxGeometry(37, 1.2, 30), materials.marble, [0, 12.3, -1], 'Palace floating roof', { scale: [1, 1, 1] });
  addMesh(THREE, palace, new THREE.BoxGeometry(38.5, .34, 31.5), materials.gold, [0, 11.68, -1], 'Palace gilded roof edge');
  addMesh(THREE, palace, new THREE.CylinderGeometry(0, 7.4, 4, 4), materials.marble, [0, 14.6, 7], 'Palace triangular pediment', { rotation: [Math.PI / 4, 0, Math.PI / 4], scale: [1, .72, .42] });
  for (const x of [-10, 0, 10]) {
    const chandelier = new THREE.Group(); chandelier.position.set(x, 8.1, -1); palace.add(chandelier);
    addMesh(THREE, chandelier, new THREE.TorusGeometry(1.05, .065, 8, 32), materials.gold, [0, 0, 0], 'Palace crystal chandelier ring', { rotation: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      addMesh(THREE, chandelier, new THREE.OctahedronGeometry(.16, 1), materials.crystal, [Math.cos(a) * .9, -.32, Math.sin(a) * .9], 'Palace chandelier crystal');
    }
    chandelier.userData.phase = x;
  }
  const seats = [];
  for (const x of [-8, 8]) {
    const bench = new THREE.Group(); bench.position.set(x, 0, -5); palace.add(bench);
    addMesh(THREE, bench, new THREE.BoxGeometry(3.8, .3, 1.2), materials.rose, [0, .7, 0], 'Palace birthday velvet seat');
    for (const side of [-1, 1]) addMesh(THREE, bench, new THREE.BoxGeometry(.3, 1.5, 1.2), materials.gold, [side * 1.75, 1.4, 0], 'Palace gilded seat arm');
    seats.push(bench);
  }
  return { palace, seats };
}

function makeCakeNameTexture(THREE, initialName) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 256;
  const context = canvas.getContext('2d'); context.textAlign = 'center'; context.textBaseline = 'middle';
  context.fillStyle = '#fff7e8'; context.shadowColor = '#f5d282'; context.shadowBlur = 18;
  context.font = '600 104px Georgia, serif'; context.fillText(initialName, 512, 128, 950);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.userData.canvas = canvas; return texture;
}

export function createCelestiaOrb(THREE, parent, position = CELESTIA_ORB_DEFAULT) {
  const group = new THREE.Group(); group.name = 'Celestia birthday paradise destination orb'; group.position.set(position.x, position.y, position.z); parent.add(group);
  const gold = new THREE.MeshStandardMaterial({ color: '#e9ce8e', metalness: .42, roughness: .25, emissive: '#9d7440', emissiveIntensity: .18 });
  const coreMat = new THREE.MeshPhysicalMaterial({ color: '#fff0e6', emissive: '#b36b91', emissiveIntensity: .75, roughness: .12, metalness: .17, clearcoat: 1, clearcoatRoughness: .05, transmission: .08, thickness: .5 });
  const core = addMesh(THREE, group, new THREE.SphereGeometry(.76, 32, 24), coreMat, [0, 0, 0], 'Celestia rosy pearl orb');
  addMesh(THREE, group, new THREE.TorusGeometry(1.12, .04, 10, 56), gold, [0, 0, 0], 'Celestia golden orbit ring', { rotation: [Math.PI / 2.2, .18, .1] });
  const label = makeLabel(THREE, 'CELESTIA', 'THE HEAVENLY BIRTHDAY PARADISE', 5.8, 1.3); label.name = '3D inscription: CELESTIA'; label.position.set(0, 1.7, 0); group.add(label);
  const aura = createAura(THREE, group, { name: 'Celestia orb aura', color: '#f6b9d4', accent: '#ffe8b2', radius: .8, intensity: 22, distance: 13, particles: 42 });
  const orbLight = new THREE.PointLight('#f8c8dd', 18, 15, 1.8); orbLight.name = 'Celestia orb light spill'; group.add(orbLight);
  const flecks = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: '#fff1c9', size: .035, transparent: true, opacity: .9, depthWrite: false }));
  const count = 84, phases = Float32Array.from({ length: count }, () => Math.random() * Math.PI * 2), positions = new Float32Array(count * 3);
  flecks.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3)); group.add(flecks);
  return { group, core, activate: aura.activate, setReducedEffects: aura.setReducedEffects, update(dt, time, hovered = false) {
    core.scale.setScalar(1 + Math.sin(time * 1.35) * .035 + (hovered ? .06 : 0)); coreMat.emissiveIntensity = .75 + (hovered ? .32 : 0) + aura.activation;
    orbLight.intensity = 17 + Math.sin(time * .9) * 2 + aura.activation * 12; aura.update(dt, time);
    const attr = flecks.geometry.attributes.position;
    for (let i = 0; i < count; i++) { const a = phases[i] + time * (.22 + (i % 5) * .035), r = .92 + .32 * Math.sin(i * 2.1); attr.array[i * 3] = Math.cos(a) * r; attr.array[i * 3 + 1] = Math.sin(a * 1.4) * .72; attr.array[i * 3 + 2] = Math.sin(a) * r; }
    attr.needsUpdate = true;
  } };
}

export function buildCelestia(THREE) {
  const scene = new THREE.Scene(); scene.name = 'Celestia â€” The Heavenly Birthday Paradise';
  scene.background = new THREE.Color('#9bc8ee'); scene.fog = new THREE.FogExp2('#c3d9ee', .0014);
  const materials = {
    marble: new THREE.MeshStandardMaterial({ color: '#f1eee7', roughness: .22, metalness: .04 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d7b56e', roughness: .28, metalness: .58 }),
    rose: new THREE.MeshStandardMaterial({ color: '#e9b6c9', roughness: .45, metalness: .04 }),
    lavender: new THREE.MeshStandardMaterial({ color: '#c9bde5', roughness: .44, metalness: .08 }),
    ground: new THREE.MeshStandardMaterial({ color: '#8dae77', roughness: .92 }),
    grass: new THREE.MeshStandardMaterial({ color: '#88a978', roughness: .95 }),
    path: new THREE.MeshStandardMaterial({ color: '#d6cbb9', roughness: .52, metalness: .08 }),
    crystal: new THREE.MeshPhysicalMaterial({ color: '#d7f5ff', emissive: '#78c9de', emissiveIntensity: .32, roughness: .12, metalness: .18, transmission: .16, thickness: .8, clearcoat: 1 }),
    water: new THREE.MeshPhysicalMaterial({ color: '#9fdfed', emissive: '#458fa3', emissiveIntensity: .1, roughness: .15, metalness: .12, transparent: true, opacity: .82 }),
    flower: ['#f5d3da', '#fff3d8', '#cdb9e9', '#f1c58f'].map(color => new THREE.MeshStandardMaterial({ color, roughness: .65, emissive: color, emissiveIntensity: .045 }))
  };
  const sun = new THREE.DirectionalLight('#fff0d7', 2.65); sun.position.set(-30, 50, 28); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -55; sun.shadow.camera.right = 55; sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70; scene.add(sun);
  scene.add(new THREE.HemisphereLight('#e9f6ff', '#80725e', 1.8));
  const gardenFill = new THREE.PointLight('#ffe5bd', 48, 44, 1.8); gardenFill.position.set(0, 9, -38); scene.add(gardenFill);
  const plazaFill = new THREE.PointLight('#ffd4dc', 52, 35, 1.8); plazaFill.position.set(0, 9, -72); scene.add(plazaFill);
  const wishFill = new THREE.PointLight('#b8c9ff', 48, 36, 1.9); wishFill.position.set(-23, 8, -104); scene.add(wishFill);

  const skyMaterial = new THREE.ShaderMaterial({ uniforms: { uCelebration: { value: 0 } }, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vWorld; void main(){vec4 p=modelMatrix*vec4(position,1.0);vWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'uniform float uCelebration; varying vec3 vWorld; void main(){float h=normalize(vWorld).y;float t=smoothstep(-0.16,0.72,h);vec3 horizon=mix(vec3(0.98,0.77,0.70),vec3(0.82,0.87,0.97),smoothstep(-0.2,0.35,h));vec3 zenith=vec3(0.24,0.52,0.80);vec3 base=mix(horizon,zenith,t);vec3 festive=mix(base,vec3(0.72,0.48,0.82),uCelebration*.34);gl_FragColor=vec4(festive,1.0);}' });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 20), skyMaterial);
  sky.name = 'Celestia layered blue pastel sky'; scene.add(sky);
  const islandDefinitions = [[0, 25, 21, 20], [0, 0, 25, 26], [0, -38, 24, 29], [0, -73, 28, 27], [-24, -103, 26, 25], [24, -103, 26, 25]];
  const islands = islandDefinitions.map((entry, index) => addIsland(THREE, scene, ...entry, index % 3 === 0 ? materials.ground : materials.grass, index));
  const obstacleList = [];
  const bridge = addPath(THREE, scene, [[0, 32], [0, 18], [.5, 4], [0, -12], [0, -35], [0, -58], [0, -78], [-10, -93], [-24, -103]], 4.6, materials.path, 'continuous Celestia marble cloudwalk');
  const memoryBridge = addPath(THREE, scene, [[0, -78], [12, -89], [24, -103]], 4.6, materials.path, 'continuous bridge to memory garden');
  // Celestia is an open-air birthday paradise. Keep its walkable island route,
  // gardens and plaza, without a house/palace silhouette or portal gate.
  const fountain = new THREE.Group(); fountain.position.set(0, 0, -6); fountain.name = 'Cloud Garden crystal fountain'; scene.add(fountain);
  addMesh(THREE, fountain, new THREE.CylinderGeometry(4.3, 4.8, .75, 48), materials.marble, [0, .38, 0], 'Fountain carved marble basin');
  addMesh(THREE, fountain, new THREE.CylinderGeometry(3.65, 3.65, .12, 48), materials.water, [0, .83, 0], 'Fountain animated water surface', { cast: false });
  for (const radius of [1.1, 2.2, 3.05]) addMesh(THREE, fountain, new THREE.TorusGeometry(radius, .035, 8, 48), materials.crystal, [0, .91, 0], 'Fountain water ripple', { rotation: [Math.PI / 2, 0, 0] });
  addMesh(THREE, fountain, new THREE.CylinderGeometry(.48, .85, 2.2, 12), materials.marble, [0, 1.7, 0], 'Fountain crystal pedestal');
  const fountainCrystal = addMesh(THREE, fountain, new THREE.OctahedronGeometry(.9, 1), materials.crystal, [0, 3.25, 0], 'Fountain levitating crystal');
  const fountainAura = createAura(THREE, fountain, { name: 'Cloud Garden fountain aura', color: '#bfe9fa', accent: '#ffe7c4', radius: 1.7, intensity: 16, distance: 18, particles: 26 }); fountainAura.root.position.y = 2.5;

  const treeGroups = [];
  for (let i = 0; i < 16; i++) {
    const angle = i / 16 * Math.PI * 2, z = -7 + Math.sin(angle) * (12 + (i % 2) * 2);
    let x = Math.cos(angle) * (13.8 + (i % 3) * .8);
    if (Math.abs(x) < 5 && z < 14 && z > -25) x = (i % 2 ? 1 : -1) * 6.4;
    const tree = new THREE.Group(); tree.position.set(x, 0, z); tree.name = 'Celestia swaying garden tree'; scene.add(tree);
    addMesh(THREE, tree, new THREE.CylinderGeometry(.22, .42, 4.2, 9), new THREE.MeshStandardMaterial({ color: '#80634e', roughness: .92 }), [0, 2.1, 0], 'Garden tree trunk');
    const leaves = [];
    for (let j = 0; j < 5; j++) leaves.push(addMesh(THREE, tree, new THREE.IcosahedronGeometry(1, 1), [materials.flower[0], materials.flower[2], materials.grass][j % 3], [(j % 2 ? -.75 : .75), 3.3 + (j % 3) * .67, j % 2 ? .35 : -.35], 'Garden tree pastel foliage', { scale: [1.45, 1.2, 1.35] }));
    treeGroups.push({ tree, leaves, phase: angle }); obstacleList.push({ x, z, r: 1.2 });
  }
  const petalGeometry = new THREE.DodecahedronGeometry(.12, 0), flowerMesh = new THREE.InstancedMesh(petalGeometry, materials.flower[0], 280), flowerDummy = new THREE.Object3D(); flowerMesh.name = 'Instanced Celestia flower garden';
  for (let i = 0; i < 280; i++) {
    const angle = i * 2.39996, r = 5.5 + (i % 13) * .74, x = Math.cos(angle) * r, z = -7 + Math.sin(angle) * r;
    flowerDummy.position.set(x, .45 + (i % 4) * .12, z); flowerDummy.rotation.set(.1 * Math.sin(i), angle, .1 * Math.cos(i)); flowerDummy.scale.setScalar(.68 + (i % 7) * .09); flowerDummy.updateMatrix(); flowerMesh.setMatrixAt(i, flowerDummy.matrix);
  }
  flowerMesh.castShadow = false; flowerMesh.receiveShadow = true; scene.add(flowerMesh);
  const butterflyGroups = [];
  for (let i = 0; i < 12; i++) {
    const root = new THREE.Group(), wingMat = new THREE.MeshStandardMaterial({ color: i % 3 ? '#f3d6e3' : '#ddd0fa', emissive: '#9a75ad', emissiveIntensity: .08, side: THREE.DoubleSide });
    for (const side of [-1, 1]) addMesh(THREE, root, new THREE.SphereGeometry(.15, 10, 8), wingMat, [side * .18, 0, 0], 'Celestia butterfly wing', { scale: [1.2, .42, .08] });
    root.position.set(-8 + (i % 4) * 5, 1.2 + (i % 3) * .8, -8 - Math.floor(i / 4) * 5); root.name = 'Celestia floating butterfly'; scene.add(root); butterflyGroups.push({ root, phase: i * 1.7 });
  }

  const balloonGroups = [];
  for (let i = 0; i < 14; i++) {
    const group = new THREE.Group(), x = (i % 2 ? 1 : -1) * (5 + (i % 4) * 1.2), z = -66 - Math.floor(i / 2) * 1.5;
    const balloonMat = new THREE.MeshPhysicalMaterial({ color: ['#efc5d5', '#d9d0f1', '#f2dfb0', '#c8e5e4'][i % 4], roughness: .24, metalness: .08, clearcoat: .8 });
    addMesh(THREE, group, new THREE.SphereGeometry(.7, 20, 16), balloonMat, [0, 0, 0], 'Celebration floating balloon', { scale: [.76, 1, .76] });
    const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, -.6, 0), new THREE.Vector3(.08, -1.1, 0), new THREE.Vector3(-.03, -1.8, .04)]), 12, .012, 5, false), materials.gold); group.add(cord);
    group.position.set(x, 3.4 + (i % 3) * .3, z); group.name = 'Celestia birthday balloon'; scene.add(group); balloonGroups.push({ group, phase: i * .81 });
  }
  const ribbonCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-16, 6, -67), new THREE.Vector3(-9, 9, -63), new THREE.Vector3(0, 7, -65), new THREE.Vector3(9, 9, -63), new THREE.Vector3(16, 6, -67)]);
  const ribbon = new THREE.Mesh(new THREE.TubeGeometry(ribbonCurve, 64, .055, 8, false), materials.rose); ribbon.name = 'Celestia celebration ribbon'; scene.add(ribbon);

  const plaza = new THREE.Group(); plaza.position.set(0, 0, -73); plaza.name = 'Birthday Celebration Plaza'; scene.add(plaza);
  for (const [radius, y, material] of [[17, .1, materials.marble], [13.6, .17, materials.gold], [11.8, .23, materials.rose], [9.3, .3, materials.marble]]) {
    const disk = addMesh(THREE, plaza, new THREE.CylinderGeometry(radius, radius, .22, 80), material, [0, y, 0], 'Concentric birthday plaza dais', { cast: false }); disk.receiveShadow = true;
  }
  const cake = new THREE.Group(); cake.position.set(0, .52, -73); cake.name = 'Interactive three-tier birthday cake'; scene.add(cake);
  const cakeCream = new THREE.MeshPhysicalMaterial({ color: '#fff1e7', roughness: .28, clearcoat: .75 });
  const cakePink = new THREE.MeshPhysicalMaterial({ color: '#efbfd0', roughness: .25, clearcoat: .85 });
  const cakeGold = new THREE.MeshStandardMaterial({ color: '#d7ad60', metalness: .55, roughness: .25, emissive: '#b88436', emissiveIntensity: .15 });
  const cakeTiers = [
    { r: 5.2, h: 2.3, y: 1.15, mat: cakeCream }, { r: 3.9, h: 2.05, y: 3.2, mat: cakePink }, { r: 2.65, h: 1.85, y: 5.15, mat: cakeCream }
  ];
  for (const tier of cakeTiers) {
    addMesh(THREE, cake, new THREE.CylinderGeometry(tier.r * .98, tier.r, tier.h, 48), tier.mat, [0, tier.y, 0], 'Birthday cake frosted tier');
    addMesh(THREE, cake, new THREE.TorusGeometry(tier.r * .91, .15, 10, 64), materials.rose, [0, tier.y - tier.h * .25, 0], 'Birthday cake piped frosting ring', { rotation: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; addMesh(THREE, cake, new THREE.SphereGeometry(.19, 10, 8), i % 2 ? cakeGold : materials.rose, [Math.cos(a) * tier.r * .78, tier.y + tier.h * .3, Math.sin(a) * tier.r * .78], 'Birthday cake sugar flower'); }
  }
  const nameTexture = makeCakeNameTexture(THREE, DEFAULT_CELESTIA_PROFILE.name);
  let skyNameLabel = null;
  if (nameTexture) {
    const nameMaterial = new THREE.MeshBasicMaterial({ map: nameTexture, transparent: true, side: THREE.DoubleSide });
    const namePlate = addMesh(THREE, cake, new THREE.PlaneGeometry(5.5, 1.4), nameMaterial, [0, 3.4, 3.9], 'Personalized birthday cake name');
    namePlate.userData.textTexture = nameTexture;
    skyNameLabel = addMesh(THREE, scene, new THREE.PlaneGeometry(28, 6), nameMaterial, [0, 46, -83], 'Birthday name constellation'); skyNameLabel.visible = false;
  }
  const candles = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, x = Math.cos(a) * 1.7, z = Math.sin(a) * 1.7;
    addMesh(THREE, cake, new THREE.CylinderGeometry(.09, .11, .78, 12), materials.rose, [x, 6.45, z], 'Birthday cake candle');
    const flame = addMesh(THREE, cake, new THREE.SphereGeometry(.14, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffce72' }), [x, 6.95, z], 'Birthday candle flame', { scale: [.65, 1.6, .65] });
    const candleLight = new THREE.PointLight('#ffd17e', 1.4, 4, 2); candleLight.position.set(x, 7, z); cake.add(candleLight); candles.push({ flame, light: candleLight, phase: i * .8 });
  }
  const cakeAura = createAura(THREE, cake, { name: 'Birthday cake golden aura', color: '#f3c574', accent: '#fff0cf', radius: 5.5, intensity: 27, distance: 26, particles: 54 }); cakeAura.root.position.y = 4;
  const birthdayBanner = addMesh(THREE, scene, new THREE.BoxGeometry(18, 1.1, .22), materials.rose, [0, 10.2, -64], 'Birthday plaza pastel banner');
  addMesh(THREE, scene, new THREE.BoxGeometry(18.4, .14, .28), materials.gold, [0, 10.85, -64], 'Birthday banner gilt upper edge');
  const bannerText = makeLabel(THREE, 'HAPPY BIRTHDAY', 'CELESTIA CELEBRATES YOU', 11, 2.4); bannerText.position.set(0, 10.15, -63.82); scene.add(bannerText);

  const starData = [], memoryData = [], wishMaterial = new THREE.MeshPhysicalMaterial({ color: '#fff1bd', emissive: '#d19b49', emissiveIntensity: 1.1, roughness: .12, metalness: .25, clearcoat: 1 });
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2, x = -24 + Math.cos(a) * (7.2 + i % 2), z = -103 + Math.sin(a) * (7.2 + i % 2);
    const star = addMesh(THREE, scene, new THREE.OctahedronGeometry(.68, 1), wishMaterial, [x, 2.2 + (i % 3) * .7, z], 'Interactive Celestia wish star');
    const ring = addMesh(THREE, scene, new THREE.TorusGeometry(.94, .035, 8, 36), materials.crystal, [x, star.position.y, z], 'Wish star crystal orbit', { rotation: [Math.PI / 2, .3, .2] });
    const starAura = createAura(THREE, scene, { name: `Wish star aura ${i + 1}`, color: '#f4d385', accent: '#fff3c8', radius: .85, intensity: 8, distance: 9, particles: 10 }); starAura.root.position.set(x, star.position.y, z);
    starData.push({ mesh: star, ring, aura: starAura, index: i, phase: i * 1.3, used: false, rising: null });
  }
  const memoryDataEntries = [
    { x: 18, z: -98 }, { x: 24, z: -108 }, { x: 31, z: -99 }, { x: 30, z: -115 }, { x: 17, z: -115 }
  ];
  for (let i = 0; i < memoryDataEntries.length; i++) {
    const { x, z } = memoryDataEntries[i];
    const orb = addMesh(THREE, scene, new THREE.SphereGeometry(.82, 24, 18), new THREE.MeshPhysicalMaterial({ color: '#e3d4ff', emissive: '#8669b2', emissiveIntensity: .56, roughness: .14, metalness: .2, clearcoat: 1, transmission: .08 }), [x, 2.2 + i % 2, z], 'Interactive crystal memory orb');
    const band = addMesh(THREE, scene, new THREE.TorusGeometry(1.08, .035, 8, 48), materials.gold, [x, orb.position.y, z], 'Memory orb gilded orbit', { rotation: [Math.PI / 2, .2 * i, 0] });
    memoryData.push({ mesh: orb, band, index: i, phase: i * .8 });
  }
  const memoryPlatform = addMesh(THREE, scene, new THREE.CylinderGeometry(10.5, 11.5, .7, 64), materials.marble, [24, .35, -105], 'Memory Garden central platform');
  memoryPlatform.receiveShadow = true;
  addMesh(THREE, scene, new THREE.TorusGeometry(10.8, .12, 10, 64), materials.gold, [24, .75, -105], 'Memory Garden luminous path ring', { rotation: [Math.PI / 2, 0, 0] });

  const cloudMaterial = new THREE.MeshStandardMaterial({ color: '#fffaf6', roughness: 1 });
  const clouds = [];
  for (let i = 0; i < 32; i++) {
    const cloud = new THREE.Group(); cloud.name = 'Celestia drifting cloud bank';
    const width = 2.3 + (i % 4) * .65;
    for (let j = 0; j < 6; j++) addMesh(THREE, cloud, new THREE.SphereGeometry(1, 12, 8), cloudMaterial, [(j - 2.5) * width * .36, (j % 2) * .25, Math.sin(j * 1.4) * .5], 'Soft cloud puff', { scale: [width * (.58 + (j % 3) * .12), .72 + (j % 2) * .2, 1.08] });
    const x = (i % 2 ? 1 : -1) * (26 + (i % 7) * 8), z = 28 - Math.floor(i / 2) * 10;
    cloud.position.set(x, -1.8 + (i % 4) * .12, z); scene.add(cloud); clouds.push({ cloud, x, z, phase: i * 1.17, speed: .22 + (i % 5) * .035, direction: i % 2 ? 1 : -1 });
  }
  const distantIslands = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2, x = Math.cos(a) * (90 + i % 4 * 14), z = -40 + Math.sin(a) * (100 + i % 3 * 13);
    const island = addMesh(THREE, scene, new THREE.SphereGeometry(1, 20, 12), new THREE.MeshStandardMaterial({ color: i % 2 ? '#d6dcdf' : '#e8e0d6', roughness: .9 }), [x, -7 + (i % 3) * 2, z], 'Distant floating Celestia island', { scale: [13 + i % 4 * 2, 3.5, 12 + i % 3 * 2] }); distantIslands.push(island);
  }
  const dustCount = 700, dustPositions = new Float32Array(dustCount * 3), dustPhases = new Float32Array(dustCount), dustRadii = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) { dustPhases[i] = Math.random() * Math.PI * 2; dustRadii[i] = Math.random(); }
  const dustGeometry = new THREE.BufferGeometry(); dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({ color: '#fff0c6', size: .045, transparent: true, opacity: .58, depthWrite: false })); dust.name = 'Instanced golden birthday dust'; scene.add(dust);
  const fireworkCount = 360, fireworkPositions = new Float32Array(fireworkCount * 3), fireworkGeometry = new THREE.BufferGeometry(); fireworkGeometry.setAttribute('position', new THREE.BufferAttribute(fireworkPositions, 3));
  const fireworks = new THREE.Points(fireworkGeometry, new THREE.PointsMaterial({ color: '#ffe5a0', size: .12, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); fireworks.name = 'Celestia birthday finale fireworks'; scene.add(fireworks);
  const celestialRingMaterial = new THREE.MeshStandardMaterial({ color: '#f8e3a6', emissive: '#ffcc76', emissiveIntensity: .9, metalness: .25, roughness: .22, transparent: true, opacity: 0 });
  const celestialRing = addMesh(THREE, scene, new THREE.TorusGeometry(29, .28, 14, 112), celestialRingMaterial, [0, 46, -82], 'Celestia giant luminous celebration ring'); celestialRing.visible = false;

  let profile = normalizeCelestiaProfile(), ceremony = 'idle', ceremonyTime = 0, wishSphere = null, reducedEffects = false;
  function updateProfile(nextProfile) {
    profile = normalizeCelestiaProfile(nextProfile);
    if (nameTexture) {
      const canvas = nameTexture.userData.canvas, context = canvas.getContext('2d'); context.clearRect(0, 0, canvas.width, canvas.height);
      context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillStyle = '#fff7e8'; context.shadowColor = '#f5d282'; context.shadowBlur = 18;
      context.font = `600 ${profile.name.length > 15 ? 72 : 104}px Georgia, serif`; context.fillText(profile.name, 512, 128, 950); nameTexture.needsUpdate = true;
    }
    return profile;
  }
  function getNearbyInteraction(position, hostPosition = null) {
    if (!position) return null;
    const candidates = [{ kind: 'cake', position: cake.position, label: 'PRESS E TO DISCOVER THE BIRTHDAY CAKE' }];
    if (hostPosition) candidates.push({ kind: 'host', position: hostPosition, label: 'PRESS E TO SPEAK WITH YOUR BIRTHDAY HOST' });
    starData.forEach((star, index) => candidates.push({ kind: 'star', position: star.mesh.position, index, label: 'PRESS E TO MAKE A WISH' }));
    memoryData.forEach((memory, index) => candidates.push({ kind: 'memory', position: memory.mesh.position, index, label: 'PRESS E TO OPEN A MEMORY' }));
    let nearest = null;
    for (const candidate of candidates) {
      const distance = Math.hypot(candidate.position.x - position.x, candidate.position.z - position.z);
      if (distance < 4.2 && (!nearest || distance < nearest.distance)) nearest = { ...candidate, distance };
    }
    return nearest;
  }
  function interact(position, customProfile = profile, hostPosition = null) {
    const nearby = getNearbyInteraction(position, hostPosition); if (!nearby) return null;
    const currentProfile = normalizeCelestiaProfile(customProfile);
    if (nearby.kind === 'cake') {
      if (ceremony === 'idle') { ceremony = 'ready'; ceremonyTime = 0; cakeAura.activate(); return { kind: 'cake', label: `${currentProfile.name}, the candles are waiting. Make a wish when you are ready.`, action: 'wish' }; }
      return { kind: 'cake', label: ceremony === 'wished' ? `Happy birthday, ${currentProfile.name}! ${currentProfile.greeting}` : `The candles are ready for your wish, ${currentProfile.name}.`, action: 'wish' };
    }
    if (nearby.kind === 'star') {
      const star = starData[nearby.index]; star.used = true; star.rising = 0; star.aura.activate();
      return { kind: 'wish', label: currentProfile.wishes[nearby.index % currentProfile.wishes.length], action: 'wish' };
    }
    if (nearby.kind === 'memory') return { kind: 'memory', label: currentProfile.memories[nearby.index % currentProfile.memories.length], action: 'memory' };
    return { kind: 'host', label: `${currentProfile.name}, ${currentProfile.greeting}`, action: 'greeting' };
  }
  function activateWish(customProfile = profile) {
    if (ceremony === 'idle') return { kind: 'cake', label: 'Approach the cake first and the host will light its candles.', action: 'cake' };
    profile = normalizeCelestiaProfile(customProfile); ceremony = 'wished'; ceremonyTime = 0; cakeAura.activate();
    if (!wishSphere) { wishSphere = addMesh(THREE, scene, new THREE.SphereGeometry(.72, 24, 18), new THREE.MeshPhysicalMaterial({ color: '#fff3ca', emissive: '#f0c960', emissiveIntensity: 1.8, roughness: .08, metalness: .2, clearcoat: 1 }), [0, 8.6, -73], 'Birthday wish energy sphere'); wishSphere.visible = false; }
    wishSphere.visible = true; wishSphere.position.set(0, 8.4, -73);
    if (skyNameLabel) skyNameLabel.visible = true;
    celestialRing.visible = true;celestialRing.scale.setScalar(.08);celestialRingMaterial.opacity=0;
    return { kind: 'wish', label: `${profile.wish} ${profile.name}, happy birthday!`, action: 'celebration' };
  }
  function reset() {
    ceremony = 'idle'; ceremonyTime = 0; fireworks.material.opacity = 0;
    skyMaterial.uniforms.uCelebration.value = 0;celestialRing.visible=false;celestialRingMaterial.opacity=0;if(skyNameLabel)skyNameLabel.visible=false;plazaFill.intensity=52;
    for (const star of starData) { star.used = false; star.rising = null; if (star.energy) star.energy.visible = false; }
    for (const candle of candles) { candle.flame.visible = true; candle.light.intensity = 1.4; }
    if (wishSphere) wishSphere.visible = false;
    updateProfile(DEFAULT_CELESTIA_PROFILE);
  }
  function setReducedEffects(enabled) { reducedEffects = Boolean(enabled); dust.geometry.setDrawRange(0, reducedEffects ? Math.floor(dustCount * .42) : dustCount); }
  function nearWalkableBridge(curve, x, z, clearance) {
    const point = new THREE.Vector3();
    for (let i = 0; i <= 48; i++) {
      curve.getPointAt(i / 48, point);
      if (Math.hypot(point.x - x, point.z - z) <= clearance) return true;
    }
    return false;
  }
  function collides(x, z, radius = .38) {
    const insideIsland = islands.some(({ x: cx, z: cz, radiusX, radiusZ }) => {
      const rx = Math.max(.1, radiusX - radius), rz = Math.max(.1, radiusZ - radius);
      return ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 <= 1;
    });
    const insideBridge = nearWalkableBridge(bridge, x, z, 2.3 - radius) || nearWalkableBridge(memoryBridge, x, z, 2.3 - radius);
    if ((!insideIsland && !insideBridge) || Math.abs(x) > 53 - radius || z > 39 - radius || z < -126 + radius) return true;
    if (obstacleList.some(obstacle => Math.hypot(x - obstacle.x, z - obstacle.z) < obstacle.r + radius)) return true;
    return false;
  }
  function update(dt, time, visitorPosition = null) {
    fountainAura.update(dt, time); cakeAura.update(dt, time);
    fountainCrystal.rotation.y += dt * .3; fountainCrystal.position.y = 3.25 + Math.sin(time * .9) * .12;
    for (const ripple of fountain.children.filter(child => child.name === 'Fountain water ripple')) ripple.scale.setScalar(.96 + .04 * Math.sin(time * 1.2 + ripple.position.x));
    for (const { tree, leaves, phase } of treeGroups) { tree.rotation.z = Math.sin(time * .45 + phase) * .025; leaves.forEach((leaf, index) => { leaf.rotation.z = Math.sin(time * .58 + phase + index) * .035; }); }
    const cloudOpening=ceremony==='wished'?Math.min(18,ceremonyTime*1.25):0;
    for (const { cloud, x, z, phase, speed, direction } of clouds) { const side=x<0?-1:1;cloud.position.x = x + Math.sin(time * speed + phase) * 3 + direction * time * speed * .3 + side*cloudOpening; cloud.position.z = z + Math.cos(time * speed * .5 + phase) * 1.6; }
    for (const { root, phase } of butterflyGroups) { root.position.y = 1.3 + Math.sin(time * 1.4 + phase) * .75; root.rotation.y = Math.sin(time * .6 + phase) * .4; root.children.forEach((wing, index) => { wing.rotation.y = Math.sin(time * 9 + phase) * (index ? -.68 : .68); }); }
    for (const { group, phase } of balloonGroups) { group.position.y = 3.4 + Math.sin(time * .58 + phase) * .45; group.rotation.z = Math.sin(time * .42 + phase) * .09; }
    for (const star of starData) {
      const { mesh, ring, aura, phase } = star;
      mesh.rotation.y = time * .3 + phase; mesh.position.y = 2.2 + (star.index % 3) * .7 + Math.sin(time * .8 + phase) * .16;
      ring.rotation.z = time * .18 + phase; aura.update(dt, time);
      if (star.rising !== null) { star.rising += dt; if (!star.energy) { star.energy = addMesh(THREE, scene, new THREE.SphereGeometry(.18, 12, 10), new THREE.MeshBasicMaterial({ color: '#fff4c8' }), [mesh.position.x, mesh.position.y, mesh.position.z], 'Released birthday wish'); }
        star.energy.visible = true; star.energy.position.set(mesh.position.x, mesh.position.y + Math.min(22, star.rising * 3.6), mesh.position.z); star.energy.scale.setScalar(1 + Math.sin(time * 4 + phase) * .18); }
    }
    for (const { mesh, band, phase } of memoryData) { mesh.rotation.y = time * .2 + phase; mesh.position.y = 2.2 + (memoryData.indexOf(memoryData.find(entry => entry.mesh === mesh)) % 2) + Math.sin(time * .7 + phase) * .12; band.rotation.z = time * .12 + phase; }
    const dustAttr = dust.geometry.attributes.position;
    for (let i = 0; i < dustCount; i++) { const a = dustPhases[i] + time * .035, r = 12 + dustRadii[i] * 42; dustAttr.array[i * 3] = Math.cos(a) * r; dustAttr.array[i * 3 + 1] = .3 + (dustRadii[i] * 14 + time * (.06 + dustRadii[i] * .08)) % 15; dustAttr.array[i * 3 + 2] = -48 + Math.sin(a) * r * 1.55; }
    dustAttr.needsUpdate = true;
    for (const { flame, light, phase } of candles) { const lit = ceremony === 'wished' ? Math.max(0, 1 - ceremonyTime * 1.5) : ceremony === 'idle' ? .22 : 1; flame.visible = lit > .06; light.intensity = lit * (1.25 + Math.sin(time * 8 + phase) * .16); flame.scale.y = (1.3 + Math.sin(time * 8 + phase) * .12) * Math.max(.04, lit); }
    if (ceremony === 'wished') {
      ceremonyTime += dt;
      const celebration=THREE.MathUtils.smoothstep(ceremonyTime/3,0,1);
      skyMaterial.uniforms.uCelebration.value=celebration;plazaFill.intensity=52+celebration*65;
      celestialRingMaterial.opacity=THREE.MathUtils.smoothstep(ceremonyTime/2.4,0,1)*.9;celestialRing.material.emissiveIntensity=.9+Math.sin(time*1.2)*.18;
      celestialRing.scale.setScalar(.08+celebration*.92);celestialRing.rotation.z=time*.035;
      if (wishSphere) { wishSphere.position.y = 8.4 + Math.min(52, ceremonyTime * 6.1); wishSphere.material.emissiveIntensity = 1.8 + Math.sin(time * 2) * .45; }
      fireworks.material.opacity = Math.min(.85, Math.max(0, (ceremonyTime - 2.1) * .32));
      const fireAttr = fireworks.geometry.attributes.position;
      for (let i = 0; i < fireworkCount; i++) {
        const burst = Math.floor(i / 60), n = i % 60, a = n * 2.39996 + burst * 1.7, v = (ceremonyTime * 3 + dustRadii[i] * 3) % 13;
        const cx = Math.sin(burst * 6.28 / 6) * (11 + burst % 2 * 8), cz = -71 - Math.cos(burst * 6.28 / 6) * 12;
        fireAttr.array[i * 3] = cx + Math.cos(a) * v; fireAttr.array[i * 3 + 1] = 12 + Math.sin(a * 1.4) * v - v * v * .035; fireAttr.array[i * 3 + 2] = cz + Math.sin(a) * v;
      }
      fireAttr.needsUpdate = true;
    } else {fireworks.material.opacity = 0;skyMaterial.uniforms.uCelebration.value=0;plazaFill.intensity=52;}
    void visitorPosition;
  }
  const profileApi = { get value() { return profile; }, set: updateProfile };
  return { scene, update, collides, reset, setReducedEffects, getNearbyInteraction, interact, activateWish, setProfile: updateProfile, profile: profileApi, activatePortal: () => {}, pathCurve: bridge, memoryBridge, islands, ceremony: () => ceremony, treeCount: treeGroups.length, cloudCount: clouds.length, wishStarCount: starData.length, memoryCount: memoryData.length };
}
