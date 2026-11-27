import { createAura } from './aura.js';

function makeTextMesh(THREE, title, subtitle, width, height, options = {}) {
  const geometry = new THREE.PlaneGeometry(width, height);
  let material;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 1200; canvas.height = 300;
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.textAlign = 'center'; context.textBaseline = 'middle';
    context.shadowColor = options.shadow || '#a38bff'; context.shadowBlur = 26;
    const gradient = context.createLinearGradient(0, 50, 1200, 250);
    gradient.addColorStop(0, '#b8c7ff'); gradient.addColorStop(.5, '#fff4d1'); gradient.addColorStop(1, '#d8b9ff');
    context.fillStyle = gradient; context.font = `600 ${options.titleSize || 155}px Georgia, serif`;
    context.fillText(title, 600, subtitle ? 113 : 150);
    if (subtitle) {
      context.shadowBlur = 11; context.fillStyle = '#e4ddfa';
      context.font = `${options.subtitleSize || 46}px Georgia, serif`; context.fillText(subtitle, 600, 222);
    }
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  } else {
    material = new THREE.MeshBasicMaterial({ color: '#e9ddff', transparent: true, opacity: 0, side: THREE.DoubleSide });
  }
  const mesh = new THREE.Mesh(geometry, material); mesh.name = `3D inscription: ${title}`; return mesh;
}

export function createWishOrb(THREE, parent, position = { x: -5.2, y: 3.2, z: 12.2 }) {
  const group = new THREE.Group(); group.name = '11:11 Make Your Wish destination orb';
  group.position.set(position.x, position.y, position.z); parent.add(group);
  const violet = new THREE.Color('#a98aff');
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.08, .035, 10, 56), new THREE.MeshBasicMaterial({ color: violet, transparent: true, opacity: .38 }));
  halo.rotation.x = Math.PI / 2; group.add(halo);
  const orbMaterial = new THREE.MeshPhysicalMaterial({ color: '#c6b4ff', emissive: '#49348c', emissiveIntensity: .8, roughness: .12, metalness: .38, clearcoat: 1, clearcoatRoughness: .05, transmission: .12, thickness: .7 });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(.72, 32, 24), orbMaterial);
  orb.name = '11:11 — Make Your Wish'; orb.castShadow = true; group.add(orb);
  const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(.91, 1), new THREE.MeshBasicMaterial({ color: '#d7c8ff', wireframe: true, transparent: true, opacity: .3 })); group.add(cage);
  const count = 360, positions = new Float32Array(count * 3), phases = new Float32Array(count), radii = new Float32Array(count);let activeCount=count;
  for (let i = 0; i < count; i++) { phases[i] = Math.random() * Math.PI * 2; radii[i] = .22 + Math.random() * .85; }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const stars = new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#fff1c9', size: .038, transparent: true, opacity: .94, depthWrite: false })); group.add(stars);
  const aura = createAura(THREE, group, { name: '11:11 wish orb', color: '#a98aff', accent: '#ffe5b2', radius: .72, intensity: 18, distance: 10, particles: 76 });
  const label = makeTextMesh(THREE, '11:11', 'MAKE YOUR WISH', 4.2, 1.05, { titleSize: 160, subtitleSize: 40 });
  label.position.set(0, 1.62, 0); group.add(label);
  function setReducedEffects(enabled){activeCount=enabled?Math.floor(count*.45):count;geometry.setDrawRange(0,activeCount);aura.setReducedEffects(enabled);}
  return { group, orb, activate: aura.activate, setReducedEffects, update(dt, time, hovered = false) {
    orb.scale.setScalar(1 + Math.sin(time * 1.45) * .035 + (hovered ? .07 : 0));
    cage.rotation.set(time * .1, time * -.23, time * .12); halo.rotation.z = time * .14;
    halo.material.opacity = hovered ? .72 : .38; aura.update(dt, time);
    orbMaterial.emissiveIntensity = .8 + (hovered ? .35 : 0) + aura.activation * 1.45;
    const attr = geometry.attributes.position;
    for (let i = 0; i < activeCount; i++) {
      const a = phases[i] + time * (.18 + (i % 7) * .025), r = radii[i] * (1 - aura.activation * .32);
      attr.array[i * 3] = Math.cos(a) * r;
      attr.array[i * 3 + 1] = Math.sin(a * 1.31 + phases[i]) * r;
      attr.array[i * 3 + 2] = Math.sin(a) * r;
    }
    attr.needsUpdate = true;
  } };
}

export function buildWishingUniverse(THREE) {
  const scene = new THREE.Scene(); scene.name = '11:11 — Wishing Universe';
  scene.background = new THREE.Color('#090b25'); scene.fog = new THREE.FogExp2('#11152f', .0022);
  scene.add(new THREE.HemisphereLight('#c7d7ff', '#15152f', 1.15));
  const moonlight = new THREE.DirectionalLight('#d9d8ff', 1.8); moonlight.position.set(-18, 28, 14); moonlight.castShadow = true; moonlight.shadow.mapSize.set(1024, 1024); scene.add(moonlight);
  const moonGroup = new THREE.Group(); moonGroup.name = 'large bright 3D wishing-universe moon'; moonGroup.position.set(-25, 32, -43); scene.add(moonGroup);
  const lunarSurface = new THREE.Mesh(new THREE.SphereGeometry(7.4, 64, 48), new THREE.MeshPhysicalMaterial({ color: '#edf0ff', emissive: '#aabaff', emissiveIntensity: .72, roughness: .94, metalness: .02, clearcoat: .08 }));
  lunarSurface.name = 'bright full moon surface'; lunarSurface.castShadow = true; lunarSurface.receiveShadow = true; moonGroup.add(lunarSurface);
  const moonHalo = new THREE.Mesh(new THREE.SphereGeometry(8.55, 40, 32), new THREE.MeshBasicMaterial({ color: '#a9c1ff', transparent: true, opacity: .17, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false }));
  moonHalo.name = 'soft blue lunar aura'; moonGroup.add(moonHalo);
  const moonOuterHalo = new THREE.Mesh(new THREE.SphereGeometry(10.2, 32, 24), new THREE.MeshBasicMaterial({ color: '#8d92ff', transparent: true, opacity: .055, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false }));
  moonOuterHalo.name = 'wide moonlight haze'; moonGroup.add(moonOuterHalo);
  const craterMaterial = new THREE.MeshBasicMaterial({ color: '#8c96b1', transparent: true, opacity: .19, side: THREE.DoubleSide, depthWrite: false });
  for (const [azimuth, elevation, radius] of [[-.52,.26,1.05],[-.18,.48,.62],[.24,.19,.78],[.5,.43,.46],[.06,-.12,.52],[-.42,-.25,.38],[.43,-.24,.92]]) {
    const normal = new THREE.Vector3(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation)).normalize();
    const crater = new THREE.Mesh(new THREE.CircleGeometry(radius, 32), craterMaterial); crater.name = 'subtle lunar crater'; crater.position.copy(normal).multiplyScalar(7.405); crater.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal); moonGroup.add(crater);
  }
  const moonLight = new THREE.PointLight('#d9e2ff', 52, 105, 1.8); moonLight.name = 'soft light from the wishing moon'; moonLight.position.copy(moonGroup.position); scene.add(moonLight);
  // A small planetary neighborhood makes the sky feel like a living universe.
  const celestialBodies=[];
  function addCelestialBody(name, position, radius, color, emissive, ringColor = null) {
    const body=new THREE.Group();body.name=`${name} celestial body`;body.position.set(...position);scene.add(body);
    const sphere=new THREE.Mesh(new THREE.SphereGeometry(radius,32,24),new THREE.MeshPhysicalMaterial({color,emissive,emissiveIntensity:.32,roughness:.42,metalness:.16,clearcoat:.72,clearcoatRoughness:.18}));
    sphere.name=`${name} planet surface`;sphere.castShadow=true;body.add(sphere);
    if(ringColor){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(radius*1.55,.16,8,96),new THREE.MeshBasicMaterial({color:ringColor,transparent:true,opacity:.72,blending:THREE.AdditiveBlending,depthWrite:false}));
      ring.name=`${name} luminous planetary ring`;ring.rotation.set(.68,.1,.2);body.add(ring);
      const outerRing=new THREE.Mesh(new THREE.TorusGeometry(radius*1.92,.045,6,96),new THREE.MeshBasicMaterial({color:'#e7e0ff',transparent:true,opacity:.48,depthWrite:false}));
      outerRing.rotation.copy(ring.rotation);body.add(outerRing);
    }
    celestialBodies.push(body);return body;
  }
  const ringPlanet=addCelestialBody('lavender ringed', [27,29,-49], 3.15, '#c9afff', '#684cae', '#f0d2ff');
  const ringMoon=new THREE.Mesh(new THREE.SphereGeometry(.48,18,14),new THREE.MeshStandardMaterial({color:'#e6edff',emissive:'#747fae',emissiveIntensity:.42,roughness:.58}));
  ringMoon.name='small moon orbiting the lavender planet';ringMoon.position.set(5.1,.9,0);ringPlanet.add(ringMoon);
  addCelestialBody('ice blue', [55,25,2], 2.05, '#9de6f4', '#317f9c', '#b4f4ff');
  addCelestialBody('golden wish', [-5,43,55], 1.3, '#f5d797', '#a87a31');
  addCelestialBody('violet distant', [-55,23,3], 1.65, '#c6a8ff', '#6545ac');
  const violetLight = new THREE.PointLight('#9c72ff', 90, 44, 1.7); violetLight.position.set(0, 11, -12); scene.add(violetLight);
  const auroraLight = new THREE.PointLight('#52e8c5', 68, 65, 1.8); auroraLight.position.set(2, 19, -36); scene.add(auroraLight);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(52, 96), new THREE.MeshPhysicalMaterial({ color: '#b7c5e8', roughness: .25, metalness: .28, clearcoat: .9, clearcoatRoughness: .1 }));
  floor.name = 'polar cosmic ice floor'; floor.rotation.x = -Math.PI / 2; floor.position.y = -.24; floor.receiveShadow = true; scene.add(floor);
  for (const radius of [9, 15, 24, 36, 48]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, radius < 20 ? .035 : .024, 6, 160), new THREE.MeshBasicMaterial({ color: radius % 2 ? '#8fc9df' : '#bda2ff', transparent: true, opacity: .18 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = -.17 + radius * .0005; scene.add(ring);
  }

  // Distant angular ice peaks form an Arctic horizon while the chamber stays open to space.
  const peaks = [];
  for (let i = 0; i < 28; i++) {
    const angle = i / 28 * Math.PI * 2, radius = 43 + (i % 4) * 1.4, height = 8 + (i * 7 % 13);
    const peak = new THREE.Mesh(new THREE.ConeGeometry(4.1 + (i % 3), height, 5), new THREE.MeshStandardMaterial({ color: i % 3 ? '#29355a' : '#3b3f70', roughness: .88, metalness: .12 }));
    peak.name = 'distant arctic mountain'; peak.position.set(Math.cos(angle) * radius, height * .48 - .5, Math.sin(angle) * radius); peak.rotation.y = i * .73; peak.castShadow = true; scene.add(peak); peaks.push(peak);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.55 + (i % 3) * .4, height * .28, 5), new THREE.MeshStandardMaterial({ color: '#cbd7ed', roughness: .8 }));
    cap.position.set(peak.position.x, height * .79, peak.position.z); cap.rotation.y = peak.rotation.y; scene.add(cap);
  }

  // Aurora curtains use a softly tinted mesh with animated vertex waves.
  const auroraMeshes = [], auroraBases = [];
  const palette = ['#39d9a0', '#49e2df', '#5ea5ff', '#a878f3', '#46dcae'];
  for (let layer = 0; layer < 6; layer++) {
    const cols = 96, rows = 14, positions = new Float32Array((cols + 1) * (rows + 1) * 3), base = new Float32Array(positions.length), colors = new Float32Array(positions.length), indices = [];
    const colorA = new THREE.Color(palette[layer % palette.length]), colorB = new THREE.Color(palette[(layer + 2) % palette.length]);
    for (let row = 0; row <= rows; row++) for (let col = 0; col <= cols; col++) {
      const n = (row * (cols + 1) + col) * 3, x = -48 + col, y = 13 + row * 1.35;
      positions[n] = base[n] = x; positions[n + 1] = base[n + 1] = y; positions[n + 2] = base[n + 2] = -37 + layer * 1.8;
      const c = colorA.clone().lerp(colorB, col / cols * .72); colors[n] = c.r; colors[n + 1] = c.g; colors[n + 2] = c.b;
      if (row < rows && col < cols) { const a = row * (cols + 1) + col, b = a + 1, c0 = a + cols + 1, d = c0 + 1; indices.push(a, c0, b, b, c0, d); }
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3)); geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geometry.setIndex(indices);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: .16 + layer * .018, blending: THREE.AdditiveBlending, depthWrite: false }));
    mesh.name = 'animated aurora curtain'; mesh.rotation.y=layer*Math.PI/3; scene.add(mesh); auroraMeshes.push(mesh); auroraBases.push(base);
  }

  // 3D 11:11 inscription above the polar globe; the lettering is a texture on real scene geometry.
  const title = makeTextMesh(THREE, '11:11', '11:11 — Make Your Wish', 16, 4.4, { titleSize: 194, subtitleSize: 48 });
  title.position.set(0, 13.6, -13); scene.add(title);
  const motto = makeTextMesh(THREE, 'Somewhere between a dream and the stars, every wish begins.', '', 19, 1.15, { titleSize: 49, shadow: '#67dfff' });
  motto.position.set(0, 10.8, -13); scene.add(motto);

  const globe = new THREE.Mesh(new THREE.SphereGeometry(2.15, 48, 32), new THREE.MeshPhysicalMaterial({ color: '#83d9e3', emissive: '#164a86', emissiveIntensity: .24, roughness: .2, metalness: .42, clearcoat: 1, clearcoatRoughness: .09 }));
  globe.name = 'polar magnetic globe'; globe.position.set(0, 5.1, -13); globe.castShadow = true; globe.receiveShadow = true; scene.add(globe);
  const globeAura = createAura(THREE, scene, { name: 'polar magnetic globe', color: '#55dfe2', accent: '#a88eff', radius: 2.15, intensity: 32, distance: 24, particles: 64 });
  globeAura.root.position.copy(globe.position);
  const globeHalo = new THREE.Mesh(new THREE.TorusGeometry(2.6, .04, 8, 100), new THREE.MeshBasicMaterial({ color: '#d5c4ff', transparent: true, opacity: .58 })); globeHalo.position.copy(globe.position); globeHalo.rotation.x = Math.PI / 2.5; scene.add(globeHalo);

  const fieldCurves = [];
  for (let i = 0; i < 15; i++) {
    const angle = i / 15 * Math.PI * 2, points = [];
    for (let j = 0; j <= 36; j++) {
      const t = j / 36 * Math.PI, width = 3.05 + Math.sin(t) * 6.4;
      points.push(new THREE.Vector3(Math.sin(angle) * width, 5.1 + Math.cos(t) * (2.15 + Math.sin(t) * 5.4), -13 + Math.cos(angle) * width * .28));
    }
    const curve = new THREE.CatmullRomCurve3(points); fieldCurves.push(curve);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 72, .026, 6, false), new THREE.MeshBasicMaterial({ color: i % 2 ? '#76dfff' : '#b79bff', transparent: true, opacity: .5 }));
    tube.name = 'visible magnetic field line'; scene.add(tube);
  }
  const particleCount = 520, particlePositions = new Float32Array(particleCount * 3), particlePhase = new Float32Array(particleCount), particleLine = new Uint8Array(particleCount);
  for (let i = 0; i < particleCount; i++) { particlePhase[i] = Math.random(); particleLine[i] = i % fieldCurves.length; }
  const particleGeometry = new THREE.BufferGeometry(); particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  const fieldParticles = new THREE.Points(particleGeometry, new THREE.PointsMaterial({ color: '#e4dcff', size: .075, transparent: true, opacity: .86, depthWrite: false })); fieldParticles.name = 'flowing magnetic particles'; scene.add(fieldParticles);

  const starCount = 6800, starPositions = new Float32Array(starCount * 3), starPhase = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const azimuth=Math.random()*Math.PI*2,elevation=.1+Math.random()*1.25,distance=66+Math.random()*36,horizontal=Math.cos(elevation)*distance;
    starPositions[i*3]=Math.sin(azimuth)*horizontal;starPositions[i*3+1]=6+Math.sin(elevation)*distance;starPositions[i*3+2]=-Math.cos(azimuth)*horizontal;starPhase[i]=Math.random()*8;
  }
  const starGeometry = new THREE.BufferGeometry(); starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: '#e9eaff', size: .12, transparent: true, opacity: .8, sizeAttenuation: true, depthWrite: false })); stars.name = 'distant universe stars'; scene.add(stars);
  const brightStarCount=1200,brightStarPositions=new Float32Array(brightStarCount*3);
  for(let i=0;i<brightStarCount;i++){
    const azimuth=Math.random()*Math.PI*2,elevation=.14+Math.random()*1.15,distance=58+Math.random()*28,horizontal=Math.cos(elevation)*distance;
    brightStarPositions[i*3]=Math.sin(azimuth)*horizontal;brightStarPositions[i*3+1]=7+Math.sin(elevation)*distance;brightStarPositions[i*3+2]=-Math.cos(azimuth)*horizontal;
  }
  const brightStarGeometry=new THREE.BufferGeometry();brightStarGeometry.setAttribute('position',new THREE.BufferAttribute(brightStarPositions,3));
  const brightStars=new THREE.Points(brightStarGeometry,new THREE.PointsMaterial({color:'#fff2d4',size:.2,transparent:true,opacity:.78,sizeAttenuation:true,depthWrite:false,blending:THREE.AdditiveBlending}));brightStars.name='bright twinkling wish stars';scene.add(brightStars);

  const constellations=[];
  const constellationShapes=[
    [[-47,37,-45],[-41,42,-44],[-35,39,-43],[-31,46,-43],[-25,44,-42]],
    [[-15,50,-49],[-10,44,-48],[-4,47,-47],[2,42,-46],[8,48,-46]],
    [[13,38,-48],[19,43,-47],[25,39,-46],[31,45,-45],[37,42,-44]],
    [[-43,17,-42],[-37,22,-41],[-32,18,-40],[-28,25,-39]]
  ];
  for(let i=0;i<constellationShapes.length;i++)for(let direction=0;direction<4;direction++){
    const angle=direction*Math.PI/2,cos=Math.cos(angle),sin=Math.sin(angle);
    const points=constellationShapes[i].map(([x,y,z])=>new THREE.Vector3(x*cos+z*sin,y,-x*sin+z*cos)),group=new THREE.Group();group.name=`celestial constellation ${i*4+direction+1}`;
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:i%2?'#b6a7ff':'#b4e8ff',transparent:true,opacity:.42,depthWrite:false}));line.name='constellation connecting lines';group.add(line);
    const nodes=new THREE.Points(new THREE.BufferGeometry().setFromPoints(points),new THREE.PointsMaterial({color:'#fff1cf',size:.34,transparent:true,opacity:.9,sizeAttenuation:true,depthWrite:false,blending:THREE.AdditiveBlending}));nodes.name='constellation star nodes';group.add(nodes);scene.add(group);constellations.push({group,line,nodes,phase:i*.9+direction*.55});
  }

  const shootingStars = [];
  for (let i = 0; i < 24; i++) {
    const group = new THREE.Group();
    const points = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-5.2, -1.7, 0)];
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: i % 3 === 0 ? '#fff0c4' : '#c8caff', transparent: true, opacity: .92 }));
    line.name = 'shooting star with luminous trail'; group.add(line);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff6d7' }));
    head.name = 'shooting star head'; group.add(head);
    scene.add(group); shootingStars.push({ group, offset: i * .37, azimuth:i/24*Math.PI*2, radius:55+(i%4)*3 });
  }

  const wishSkyMessage = makeTextMesh(THREE, 'MAY ALL YOUR WISHES COME TRUE, SWEETIE', '♡ 11:11 · TUN TUN ♡', 25, 4.8, { titleSize: 56, subtitleSize: 42, shadow: '#f1ca88' });
  wishSkyMessage.name = '3D inscription: May all your wishes come true, sweetie';
  wishSkyMessage.position.set(0, 23, -37); wishSkyMessage.visible = false; scene.add(wishSkyMessage);
  const wishFireworks = [];
  const wishFireworkPalette = ['#ffd88c', '#d4b5ff', '#8de9f3'];
  for (let burstIndex = 0; burstIndex < 5; burstIndex++) {
    const angle=burstIndex/5*Math.PI*2,radius=32,count=200,origin=new THREE.Vector3(Math.sin(angle)*radius,21+(burstIndex===2?5:0),-Math.cos(angle)*radius);
    const positions = new Float32Array(count * 3), velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const azimuth = Math.random() * Math.PI * 2, elevation = Math.acos(2 * Math.random() - 1), speed = 4.2 + Math.random() * 5.4;
      velocities[i * 3] = Math.sin(elevation) * Math.cos(azimuth) * speed;
      velocities[i * 3 + 1] = Math.cos(elevation) * speed;
      velocities[i * 3 + 2] = Math.sin(elevation) * Math.sin(azimuth) * speed;
      positions[i * 3] = origin.x; positions[i * 3 + 1] = origin.y; positions[i * 3 + 2] = origin.z;
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({ color: wishFireworkPalette[burstIndex], size: .19, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    const points = new THREE.Points(geometry, material); points.name = 'wish celebration fireworks burst'; points.visible = false; scene.add(points);
    wishFireworks.push({ points, origin, velocities, count, delay: burstIndex * .62 });
  }
  const wishCelebrationLight = new THREE.PointLight('#ffdfa0', 0, 70, 1.55); wishCelebrationLight.position.set(0, 21, -28); scene.add(wishCelebrationLight);
  let wishCelebrationActive = false, wishCelebrationElapsed = 0;

  const returnArch = new THREE.Group(); returnArch.position.set(0, 0, 43); scene.add(returnArch);
  const archMaterial = new THREE.MeshPhysicalMaterial({ color: '#c6caff', emissive: '#6e62b2', emissiveIntensity: .7, roughness: .18, metalness: .45, clearcoat: 1 });
  for (const x of [-2.35, 2.35]) {
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(.3, .48, 8, 10), archMaterial); pier.position.set(x, 4, 0); pier.castShadow = true; returnArch.add(pier);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(.58, 1), archMaterial); crystal.position.set(x, 8.6, 0); returnArch.add(crystal);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.2, .34, .6), archMaterial); lintel.position.y = 8.15; returnArch.add(lintel);
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 7.3), new THREE.MeshBasicMaterial({ color: '#a6baff', transparent: true, opacity: .17, side: THREE.DoubleSide, depthWrite: false })); portal.position.set(0, 4.1, -.12); returnArch.add(portal);
  const portalRing = new THREE.Mesh(new THREE.TorusGeometry(2.18, .075, 10, 56), archMaterial); portalRing.position.set(0, 4.1, -.18); returnArch.add(portalRing);
  const portalAura = createAura(THREE, returnArch, { name: 'celestial return portal', color: '#929eff', accent: '#cbb9ff', radius: 2.35, intensity: 28, distance: 22, particles: 64, beam: true, beamLength: 14, beamDirection: -1 });
  portalAura.root.position.set(0, 4.1, 0);
  const returnLabel = makeTextMesh(THREE, 'BACK TO YOUR BIRTHDAY WORLD', '', 5.8, .8, { titleSize: 42, shadow: '#aab7ff' }); returnLabel.position.set(0, 9.4, 0); returnArch.add(returnLabel);

  const obstacles = peaks.map(peak => ({ x: peak.position.x, z: peak.position.z, r: 2.8 }));
  function collides(x, z, radius = .38) {
    if (Math.abs(x) > 50 - radius || Math.abs(z) > 50 - radius) return true;
    return obstacles.some(o => Math.hypot(x - o.x, z - o.z) < o.r + radius);
  }
  let reduced = false, activeStarCount = starCount, activeBrightStarCount=brightStarCount, activeFieldParticles = particleCount;
  function setReducedEffects(value) {
    reduced = Boolean(value);
    globeAura.setReducedEffects(reduced); portalAura.setReducedEffects(reduced);
    activeStarCount = reduced ? Math.floor(starCount * .42) : starCount;
    activeBrightStarCount=reduced?Math.floor(brightStarCount*.42):brightStarCount;
    activeFieldParticles = reduced ? Math.floor(particleCount * .38) : particleCount;
    starGeometry.setDrawRange(0, activeStarCount);brightStarGeometry.setDrawRange(0,activeBrightStarCount);particleGeometry.setDrawRange(0, activeFieldParticles);
    for (let i = 0; i < shootingStars.length; i++) if (reduced && i % 2) shootingStars[i].group.visible = false;
    for (const burst of wishFireworks) burst.points.geometry.setDrawRange(0, reduced ? Math.floor(burst.count * .55) : burst.count);
    for (const mesh of auroraMeshes) mesh.material.opacity = reduced ? .1 : .16;
  }
  function update(dt, time) {
    for (let layer = 0; layer < auroraMeshes.length; layer++) {
      const geometry = auroraMeshes[layer].geometry, attr = geometry.attributes.position, base = auroraBases[layer];
      for (let i = 0; i < attr.count; i++) {
        const n = i * 3, x = base[n], y = base[n + 1], row = (y - 13) / 1.35;
        attr.array[n] = x + Math.sin(row * .42 + time * .28 + layer) * (.55 + layer * .12);
        attr.array[n + 1] = y + Math.sin(x * .11 + time * (.3 + layer * .025) + row * .31) * (.55 + row * .055) + Math.sin(x * .07 - time * .2) * .65;
      }
      attr.needsUpdate = true;
    }
    const fieldAttr = particleGeometry.attributes.position;
    for (let i = 0; i < activeFieldParticles; i++) {
      const curve = fieldCurves[particleLine[i]], t = (particlePhase[i] + time * .075) % 1, p = curve.getPointAt(t);
      fieldAttr.array[i * 3] = p.x; fieldAttr.array[i * 3 + 1] = p.y; fieldAttr.array[i * 3 + 2] = p.z;
    }
    fieldAttr.needsUpdate = true;
    stars.material.opacity = reduced ? .5 : .68 + Math.sin(time * .75) * .08;
    brightStars.material.opacity=reduced ? .52 : .68 + Math.sin(time*1.8)*.16;
    moonGroup.rotation.y = time * .006; moonLight.intensity = 52 + Math.sin(time * .2) * 3.5;
    for(const [i,body] of celestialBodies.entries())body.rotation.y=time*(.018+i*.006);
    for(const {line,nodes,phase} of constellations){const shimmer=.3+Math.sin(time*1.2+phase)*.12;line.material.opacity=shimmer;nodes.material.opacity=.68+Math.sin(time*1.65+phase)*.24;}
    globe.rotation.y = time * .045; globeHalo.rotation.z = time * .055; portalRing.rotation.z = time * .12;
    violetLight.intensity = 82 + Math.sin(time * .6) * 12; auroraLight.intensity = 62 + Math.sin(time * .44 + 1) * 11;
    globeAura.update(dt, time); portalAura.update(dt, time);
    for (const [starIndex, { group, offset, azimuth, radius }] of shootingStars.entries()) {
      const phase = (time + offset) % 9;
      group.visible = phase < 2.6 && (!reduced || starIndex % 2 === 0);
      if (group.visible) {
        const t = phase / 2.6;
        const sweep=azimuth+(t-.5)*.2;
        group.position.set(Math.sin(sweep)*radius,28-t*8+Math.sin(offset)*2,-Math.cos(sweep)*radius);
        group.rotation.set(0,sweep,-.3-(offset%3)*.07);
        const fade = Math.min(1, t * 6, (1 - t) * 5);
        group.children[0].material.opacity = fade * .92;
        group.children[1].material.opacity = fade;
      }
    }
    if (wishCelebrationActive) {
      wishCelebrationElapsed += dt;
      for (const burst of wishFireworks) {
        const age = wishCelebrationElapsed - burst.delay, visible = age >= 0 && age < 3.2;
        burst.points.visible = visible;
        if (!visible) continue;
        const attr = burst.points.geometry.attributes.position;
        for (let i = 0; i < burst.count; i++) {
          const n = i * 3;
          attr.array[n] = burst.origin.x + burst.velocities[n] * age;
          attr.array[n + 1] = burst.origin.y + burst.velocities[n + 1] * age - 1.65 * age * age;
          attr.array[n + 2] = burst.origin.z + burst.velocities[n + 2] * age;
        }
        attr.needsUpdate = true;
        burst.points.material.opacity = Math.min(1, age * 3.5, (3.2 - age) * .62);
      }
      wishCelebrationLight.intensity = Math.max(0, 115 * (1 - wishCelebrationElapsed / 5.2));
      if (wishCelebrationElapsed >= 5.2) wishCelebrationActive = false;
    }
  }
  function celebrateWish() { wishCelebrationElapsed = 0; wishCelebrationActive = true; wishSkyMessage.visible = true; wishCelebrationLight.intensity = 1; }
  function resetWishCelebration() { wishCelebrationElapsed = 0; wishCelebrationActive = false; wishSkyMessage.visible = false; wishCelebrationLight.intensity = 0; for (const burst of wishFireworks) { burst.points.visible = false; burst.points.material.opacity = 0; } }
  setReducedEffects(typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  return { scene, update, collides, obstacles, fieldLineCount: fieldCurves.length, starCount, setReducedEffects, activatePortal:portalAura.activate, celebrateWish, resetWishCelebration };
}
