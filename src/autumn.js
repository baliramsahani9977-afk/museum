import { createAura } from './aura.js';

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
}

function createSky(THREE, scene) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uSunDirection: { value: new THREE.Vector3(.35, .34, -.88).normalize() } },
    vertexShader: `varying vec3 vDirection; void main(){vDirection=mat3(modelMatrix)*position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `
      varying vec3 vDirection;
      uniform vec3 uSunDirection;
      void main(){
        vec3 d=normalize(vDirection); float h=d.y;
        vec3 low=mix(vec3(.43,.09,.16),vec3(.86,.25,.20),smoothstep(-.34,-.03,h));
        low=mix(low,vec3(1.0,.62,.39),smoothstep(-.05,.055,h));
        vec3 mid=mix(low,vec3(.70,.83,.94),smoothstep(.015,.19,h));
        vec3 sky=mix(mid,vec3(.20,.47,.76),smoothstep(.15,.53,h));
        sky=mix(sky,vec3(.12,.31,.61),smoothstep(.48,.94,h)*.45);
        float sunGlow=pow(max(dot(d,normalize(uSunDirection)),0.0),48.0);
        float horizonGlow=pow(max(dot(d,normalize(uSunDirection)),0.0),8.0)*.25;
        sky+=vec3(1.0,.55,.30)*horizonGlow+vec3(1.0,.84,.64)*sunGlow;
        gl_FragColor=vec4(sky,1.0);
      }`,
    side: THREE.BackSide, depthWrite: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(185, 40, 28), material);
  sky.name = 'blue daytime sky fading to a red golden sunset horizon'; sky.frustumCulled = false; scene.add(sky);
  return sky;
}

function makeLeafShape(THREE) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -.62); shape.quadraticCurveTo(.1, -.12, .38, .03);
  shape.quadraticCurveTo(.12, .1, .5, .46); shape.quadraticCurveTo(.12, .3, .06, .76);
  shape.quadraticCurveTo(-.13, .34, -.5, .48); shape.quadraticCurveTo(-.17, .13, -.39, .02);
  shape.quadraticCurveTo(-.09, -.12, 0, -.62);
  return new THREE.ShapeGeometry(shape, 1);
}

function addBird(THREE, parent, materials, scale = 1, perched = false) {
  const root = new THREE.Group(); root.scale.setScalar(scale); parent.add(root);
  const body = new THREE.Mesh(new THREE.SphereGeometry(.24, 10, 8), materials.birdBody); body.scale.set(1.45, .75, .82); root.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.14, 10, 8), materials.birdBody); head.position.set(.28, .11, -.02); root.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.055, .22, 5), materials.beak); beak.rotation.z = -Math.PI / 2; beak.position.set(.46, .09, -.02); root.add(beak);
  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.022, 6, 5), materials.eye); eye.position.set(.31, .13, side * .105); root.add(eye); eyes.push(eye);
  }
  const wings = [];
  for (const side of [-1, 1]) {
    const wing = new THREE.Group(); wing.position.set(-.05, .08, side * .12); root.add(wing);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(.2, 9, 7), materials.wing);
    mesh.scale.set(1.25, .16, .72); mesh.position.set(-.03, .02, side * .19); wing.add(mesh);
    wing.rotation.x = side * -.12; wings.push(wing);
  }
  if (perched) {
    const tail = new THREE.Mesh(new THREE.ConeGeometry(.12, .46, 5), materials.wing); tail.rotation.z = Math.PI / 2; tail.position.set(-.38, -.02, 0); root.add(tail);
  }
  root.userData.wings = wings; root.userData.perched = perched; return root;
}

function createDeer(THREE, parent, materials, x, z, scale = 1) {
  const root = new THREE.Group(); root.name = 'meadow deer'; root.position.set(x, 0, z); root.scale.setScalar(scale); parent.add(root);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.55, 1.22, 5, 9), materials.deer); torso.rotation.z = Math.PI / 2; torso.position.y = 1.38; root.add(torso);
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(.25, .72, 4, 8), materials.deer); neck.position.set(.53, 1.9, 0); neck.rotation.z = -.34; root.add(neck);
  const head = new THREE.Group(); head.position.set(.78, 2.27, 0); root.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(.31, 12, 9), materials.deer); skull.scale.set(1.1, .86, .78); head.add(skull);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(.17, 9, 7), materials.muzzle); muzzle.scale.set(1.18, .68, .7); muzzle.position.set(.27, -.12, 0); head.add(muzzle);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(.11, .45, 5), materials.deer); ear.position.set(-.03, .27, side * .21); ear.rotation.z = -.28; ear.rotation.x = side * .38; head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.04, 7, 6), materials.eye); eye.position.set(.11, .05, side * .25); head.add(eye);
    const antlerStem = new THREE.Mesh(new THREE.CylinderGeometry(.025, .05, .76, 5), materials.antler); antlerStem.position.set(-.11, .65, side * .14); antlerStem.rotation.z = -.18; head.add(antlerStem);
    for (let tine = 0; tine < 2; tine++) {
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(.012, .032, .36, 4), materials.antler);
      branch.position.set(-.14 + tine * .18, .85 + tine * .08, side * (.16 + tine * .1)); branch.rotation.z = -.45; head.add(branch);
    }
  }
  const legs = [];
  for (const lx of [-.52, .47]) for (const lz of [-.23, .23]) {
    const leg = new THREE.Group(); leg.position.set(lx, 1.13, lz); root.add(leg);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(.055, .075, .93, 6), materials.deer); shin.position.y = -.44; leg.add(shin);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(.065, .085, .15, 5), materials.hoof); hoof.position.set(.04, -.91, 0); leg.add(hoof); legs.push(leg);
  }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.12, .32, 6), materials.muzzle); tail.position.set(-.82, 1.55, 0); tail.rotation.z = Math.PI / 2; root.add(tail);
  root.userData.legs = legs; root.userData.head = head; return root;
}

function createRabbit(THREE, parent, materials, x, z, scale = 1) {
  const root = new THREE.Group(); root.name = 'meadow rabbit'; root.position.set(x, .1, z); root.scale.setScalar(scale); parent.add(root);
  const body = new THREE.Mesh(new THREE.SphereGeometry(.34, 12, 9), materials.rabbit); body.scale.set(1.35, .82, .9); body.position.y = .38; root.add(body);
  const head = new THREE.Group(); head.position.set(.31, .67, 0); root.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 9), materials.rabbit); face.scale.set(1.02, .96, .88); head.add(face);
  const ears = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(.065, .45, 4, 7), materials.rabbit); ear.position.set(-.02, .38, side * .1); ear.rotation.z = -.16 + side * .08; ear.rotation.x = side * .16; head.add(ear); ears.push(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.026, 6, 5), materials.eye); eye.position.set(.11, .03, side * .18); head.add(eye);
  }
  const tail = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 7), materials.muzzle); tail.position.set(-.43, .47, 0); root.add(tail);
  root.userData.ears = ears; root.userData.head = head; return root;
}

function createSquirrel(THREE, parent, materials, x, z) {
  const root = new THREE.Group(); root.position.set(x, 0, z); parent.add(root);
  const body = new THREE.Mesh(new THREE.SphereGeometry(.38, 12, 9), materials.squirrel); body.scale.set(.82, 1.42, .78); body.position.y = .62; root.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.23, 11, 8), materials.squirrel); head.position.set(.05, 1.16, 0); root.add(head);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), materials.muzzle); muzzle.position.set(.22, 1.1, 0); root.add(muzzle);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(.09, .24, 5), materials.squirrel); ear.position.set(-.03, 1.39, side * .14); root.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.028, 6, 5), materials.eye); eye.position.set(.18, 1.2, side * .17); root.add(eye);
  }
  const tailCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-.19, .45, 0), new THREE.Vector3(-.65, .62, 0), new THREE.Vector3(-.7, 1.15, 0), new THREE.Vector3(-.45, 1.55, 0), new THREE.Vector3(-.14, 1.34, 0)]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 20, .18, 8, false), materials.squirrel); root.add(tail); root.userData.tail = tail;
  return root;
}

export const AUTUMN_MUSEUM_ORB_POSITION = Object.freeze({ x: -5.2, y: 3.2, z: -32.2 });

export function createAutumnOrb(THREE, parent, position = AUTUMN_MUSEUM_ORB_POSITION) {
  const group = new THREE.Group(); group.name = 'Autumn Reverie destination orb'; group.position.set(position.x, position.y, position.z); parent.add(group);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.08, .035, 10, 56), new THREE.MeshBasicMaterial({ color: '#ffb56b', transparent: true, opacity: .36, depthWrite: false })); halo.rotation.x = Math.PI / 2; group.add(halo);
  const coreMaterial = new THREE.MeshPhysicalMaterial({ color: '#ffc978', emissive: '#b85027', emissiveIntensity: .9, roughness: .16, metalness: .24, clearcoat: 1, clearcoatRoughness: .06 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(.72, 32, 24), coreMaterial); core.name = 'A Moment Together'; core.castShadow = true; group.add(core);
  const labelCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (labelCanvas) {
    labelCanvas.width = 1200; labelCanvas.height = 300;
    const ctx = labelCanvas.getContext('2d'), gradient = ctx.createLinearGradient(0, 0, 1200, 0);
    gradient.addColorStop(0, '#f4b276'); gradient.addColorStop(.52, '#fff1d0'); gradient.addColorStop(1, '#de8056');
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = '#ef9e63'; ctx.shadowBlur = 22;
    ctx.fillStyle = gradient; ctx.font = '600 112px Georgia, serif'; ctx.fillText('A MOMENT TOGETHER', 600, 116);
    ctx.shadowBlur = 9; ctx.fillStyle = '#ffdfb8'; ctx.font = '42px Georgia, serif'; ctx.fillText('AUTUMN REVERIE', 600, 222);
  }
  const labelTexture = labelCanvas ? new THREE.CanvasTexture(labelCanvas) : null;
  if (labelTexture) labelTexture.colorSpace = THREE.SRGBColorSpace;
  const labelMaterial = labelTexture ? new THREE.MeshBasicMaterial({ map: labelTexture, transparent: true, depthWrite: false, side: THREE.DoubleSide }) : new THREE.MeshBasicMaterial({ color: '#ffd5a2', transparent: true, opacity: 0, side: THREE.DoubleSide });
  const label = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.2), labelMaterial); label.name = '3D inscription: A Moment Together'; label.position.set(0, 1.66, 0); group.add(label);
  const aura = createAura(THREE, group, { name: 'autumn horizon orb', color: '#ff8d4d', accent: '#ffe0a1', radius: .72, intensity: 22, distance: 12, particles: 48 });
  const seed = seededRandom(7123), count = 110, positions = new Float32Array(count * 3), phases = new Float32Array(count);
  for (let i = 0; i < count; i++) phases[i] = seed() * Math.PI * 2;
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const flecks = new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#ffe9b3', size: .04, transparent: true, opacity: .84, depthWrite: false, blending: THREE.AdditiveBlending })); group.add(flecks);
  let activeCount = count;
  function setReducedEffects(enabled) { aura.setReducedEffects(enabled); activeCount = enabled ? Math.floor(count * .4) : count; geometry.setDrawRange(0, activeCount); }
  return { group, core, activate: aura.activate, setReducedEffects, update(dt, time, hovered = false) {
    aura.update(dt, time); core.scale.setScalar(1 + Math.sin(time * 1.6) * .03 + (hovered ? .06 : 0));
    coreMaterial.emissiveIntensity = .9 + (hovered ? .3 : 0) + aura.activation * 1.4; halo.rotation.z = time * .16;
    halo.material.opacity = (hovered ? .65 : .36) + aura.activation * .25;
    const attr = geometry.attributes.position;
    const visible = activeCount;
    for (let i = 0; i < visible; i++) {
      const a = phases[i] + time * (.25 + (i % 5) * .025), r = .77 + .38 * Math.sin(i * 2.1 + time * .55);
      attr.array[i * 3] = Math.cos(a) * r * (1 - aura.activation * .28);
      attr.array[i * 3 + 1] = Math.sin(a * 1.3) * r;
      attr.array[i * 3 + 2] = Math.sin(a) * r;
    }
    attr.needsUpdate = true;
  } };
}

export function buildAutumnReverie(THREE) {
  const scene = new THREE.Scene(); scene.name = 'Autumn Reverie — The Blooming Horizon';
  scene.fog = new THREE.FogExp2('#d3b38e', .0016);
  createSky(THREE, scene);
  scene.add(new THREE.HemisphereLight('#d9eaff', '#67734b', 1.65));
  const sun = new THREE.DirectionalLight('#ffe1b1', 2.35); sun.position.set(42, 46, -72); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -75; sun.shadow.camera.right = 75; sun.shadow.camera.top = 75; sun.shadow.camera.bottom = -75; sun.shadow.bias = -.00022; sun.shadow.normalBias = .02; scene.add(sun);
  const warmFill = new THREE.PointLight('#ffb474', 36, 150, 2); warmFill.position.set(0, 18, -80); scene.add(warmFill);
  const sunRayMaterial = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLength: { value: 28 }, uRadius: { value: 3.7 }, uIntensity: { value: .08 }, uColor: { value: new THREE.Color('#ffe6bd') } },
    vertexShader: `varying vec3 vLocal; void main(){vLocal=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `uniform float uTime;uniform float uLength;uniform float uRadius;uniform float uIntensity;uniform vec3 uColor;varying vec3 vLocal;void main(){float h=clamp((vLocal.y+uLength*.5)/uLength,0.0,1.0);float r=max(.025,(1.0-h)*uRadius);float radial=length(vLocal.xz)/r;float edge=1.0-smoothstep(.18,1.0,radial);float ends=smoothstep(0.0,.14,h)*(1.0-smoothstep(.78,1.0,h));float haze=.72+.18*sin(vLocal.x*2.7+uTime*.18)*sin(vLocal.y*.62-uTime*.13);gl_FragColor=vec4(uColor*haze,edge*ends*uIntensity);}`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const sunRayGeometry = new THREE.ConeGeometry(3.7, 28, 18, 1, true);
  for (const [x, z, yaw] of [[-12, -16, -.22], [8, -32, .18], [23, -8, -.14]]) {
    const ray = new THREE.Mesh(sunRayGeometry, sunRayMaterial); ray.name = 'soft volumetric sun ray'; ray.position.set(x, 14, z); ray.rotation.set(.13, yaw, -.18); scene.add(ray);
  }
  const groundMaterial = new THREE.MeshStandardMaterial({ color: '#657c43', roughness: .92, metalness: 0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), groundMaterial); ground.name = 'wide autumn meadow'; ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.32, -12); ground.receiveShadow = true; scene.add(ground);

  const random = seededRandom(89117);
  const rollingHills = [];
  for (let i = 0; i < 16; i++) {
    const angle = i / 16 * Math.PI * 2, r = 90 + random() * 38, hill = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshStandardMaterial({ color: i % 3 ? '#78804b' : '#8d7651', roughness: 1 }));
    hill.name = 'distant rolling meadow hill'; hill.position.set(Math.cos(angle) * r, -3.2, -16 + Math.sin(angle) * r); hill.scale.set(27 + random() * 20, 9 + random() * 7, 24 + random() * 19); hill.receiveShadow = true; scene.add(hill); rollingHills.push(hill);
  }

  // Curving, compacted-earth path leads from the entry meadow through the trees.
  const pathCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -.15, 20), new THREE.Vector3(1.5, -.13, 5), new THREE.Vector3(-2.5, -.13, -10), new THREE.Vector3(2, -.13, -29), new THREE.Vector3(-1, -.13, -54), new THREE.Vector3(4, -.13, -82)]);
  const pathPositions = [], pathIndices = [], pathSegments = 120;
  for (let i = 0; i <= pathSegments; i++) {
    const t = i / pathSegments, center = pathCurve.getPointAt(t), tangent = pathCurve.getTangentAt(t), normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    for (const side of [-1, 1]) pathPositions.push(center.x + normal.x * side * 2.4, center.y, center.z + normal.z * side * 2.4);
    if (i < pathSegments) { const a = i * 2; pathIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const pathGeometry = new THREE.BufferGeometry(); pathGeometry.setAttribute('position', new THREE.Float32BufferAttribute(pathPositions, 3)); pathGeometry.setIndex(pathIndices); pathGeometry.computeVertexNormals();
  const path = new THREE.Mesh(pathGeometry, new THREE.MeshStandardMaterial({ color: '#af8b63', roughness: .92, side: THREE.DoubleSide })); path.name = 'winding meadow path'; path.receiveShadow = true; scene.add(path);

  // Instanced flowers and grass keep the meadow rich without thousands of draw calls.
  const grassGeometry = new THREE.ConeGeometry(.055, .5, 4), grassMaterial = new THREE.MeshStandardMaterial({ color: '#597943', roughness: .9 });
  grassMaterial.onBeforeCompile = shader => {
    shader.uniforms.uWindTime = { value: 0 };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWindTime;');
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\ntransformed.x += sin(uWindTime + instanceMatrix[3].x * .17 + instanceMatrix[3].z * .13) * .09 * (position.y + .25);\n#endif');
    grassMaterial.userData.windShader = shader;
  };
  grassMaterial.customProgramCacheKey = () => 'autumn-grass-wind-v1';
  const grassMesh = new THREE.InstancedMesh(grassGeometry, grassMaterial, 1250); grassMesh.name = 'instanced swaying meadow grass'; grassMesh.receiveShadow = true; scene.add(grassMesh);
  const flowerColors = ['#f7e6b3', '#fffaf0', '#d69ab8', '#eccd72'];
  const flowerGeometry = new THREE.DodecahedronGeometry(.105, 0), flowers = flowerColors.map((color, index) => {
    const mesh = new THREE.InstancedMesh(flowerGeometry, new THREE.MeshStandardMaterial({ color, roughness: .54, emissive: color, emissiveIntensity: .035 }), 180);
    mesh.name = `instanced wildflowers ${index}`; mesh.castShadow = false; scene.add(mesh); return mesh;
  });
  const flowerStemMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(.018, .026, .44, 4), new THREE.MeshStandardMaterial({ color: '#52703b', roughness: .93 }), 720);
  flowerStemMesh.name = 'instanced wildflower stems'; flowerStemMesh.castShadow = false; scene.add(flowerStemMesh);
  const dummy = new THREE.Object3D(), grassPositions = [], flowerPositions = [];
  for (let i = 0; i < 1250; i++) {
    const x = (random() - .5) * 104, z = -24 + (random() - .5) * 105;
    if (Math.abs(x) < 5.2 && z > -78) continue;
    grassPositions.push([x, -.05 + random() * .04, z, random() * Math.PI * 2, .65 + random() * .8]);
  }
  grassPositions.forEach(([x, y, z, yaw, scale], i) => {
    dummy.position.set(x, y + .18 * scale, z); dummy.rotation.set(.08 * Math.sin(yaw), yaw, .05 * Math.cos(yaw)); dummy.scale.setScalar(scale); dummy.updateMatrix(); grassMesh.setMatrixAt(i, dummy.matrix);
  }); grassMesh.count = grassPositions.length; grassMesh.instanceMatrix.needsUpdate = true;
  const flowerCounts = flowerColors.map(() => 0);
  for (let i = 0; i < 720; i++) {
    const x = (random() - .5) * 94, z = -23 + (random() - .5) * 92;
    if (Math.abs(x) < 6 && z > -72) continue;
    flowerPositions.push([x, -.05, z, random() * Math.PI * 2, .55 + random() * .75, i % flowerColors.length]);
  }
  for (const entry of flowerPositions) flowerCounts[entry[5]]++;
  const flowerOffsets = []; let flowerOffset = 0;
  for (const count of flowerCounts) { flowerOffsets.push(flowerOffset); flowerOffset += count; }
  flowerCounts.fill(0);
  for (const [x, y, z, yaw, scale, colorIndex] of flowerPositions) {
    const mesh = flowers[colorIndex], i = flowerCounts[colorIndex]++;
    dummy.position.set(x, y + .48 * scale, z); dummy.rotation.set(.08 * Math.sin(yaw), yaw, .05 * Math.cos(yaw)); dummy.scale.setScalar(scale); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    const stemIndex = flowerOffsets[colorIndex] + i;
    dummy.position.set(x, y + .21 * scale, z); dummy.rotation.set(.03 * Math.sin(yaw), yaw, .025 * Math.cos(yaw)); dummy.scale.setScalar(scale); dummy.updateMatrix(); flowerStemMesh.setMatrixAt(stemIndex, dummy.matrix);
  }
  flowers.forEach((mesh, i) => { mesh.count = flowerCounts[i]; mesh.instanceMatrix.needsUpdate = true; });
  flowerStemMesh.count = flowerPositions.length; flowerStemMesh.instanceMatrix.needsUpdate = true;

  const treeMaterials = ['#b94e32', '#d37c35', '#e0ad45', '#9f3e34', '#bd8b36', '#c95a37'].map(color => new THREE.MeshStandardMaterial({ color, roughness: .84, metalness: 0 }));
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: '#5a3829', roughness: .96 });
  const branchGeometry = new THREE.CylinderGeometry(.075, .14, 2.3, 5), trunkGeometry = new THREE.CylinderGeometry(.22, .47, 6.2, 8), leafClusterGeometry = new THREE.IcosahedronGeometry(1, 1);
  const trunkInstances = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, 58); trunkInstances.name = 'instanced tree trunks'; trunkInstances.castShadow = true; trunkInstances.receiveShadow = true; scene.add(trunkInstances);
  const branchInstances = new THREE.InstancedMesh(branchGeometry, trunkMaterial, 58 * 4); branchInstances.name = 'instanced tree branches'; branchInstances.castShadow = true; scene.add(branchInstances);
  const trees = [], treeObstacles = [];
  let branchIndex = 0;
  for (let i = 0; i < 58; i++) {
    let x, z, attempts = 0;
    do { x = (random() - .5) * 150; z = -18 + (random() - .5) * 130; attempts++; }
    while (attempts < 50 && (Math.abs(x) < 8.5 && z > -88 || Math.hypot(x, z - 5) < 12));
    const scale = .78 + random() * .65, tree = new THREE.Group(); tree.name = 'swaying autumn tree'; tree.position.set(x, 0, z); tree.scale.setScalar(scale); scene.add(tree);
    dummy.position.set(x, 2.9 * scale, z); dummy.rotation.set(0, random() * Math.PI * 2, 0); dummy.scale.setScalar(scale); dummy.updateMatrix(); trunkInstances.setMatrixAt(i, dummy.matrix);
    for (let branch = 0; branch < 4; branch++) {
      dummy.position.set(x + (random() - .5) * .8 * scale, (3.25 + branch * .45) * scale, z + (random() - .5) * .55 * scale);
      dummy.rotation.set(0, random() * Math.PI * 2, (random() < .5 ? -1 : 1) * (.48 + random() * .3)); dummy.scale.setScalar(scale); dummy.updateMatrix(); branchInstances.setMatrixAt(branchIndex++, dummy.matrix);
    }
    const crown = new THREE.Group(); crown.position.y = 4.25; tree.add(crown);
    const leaves = new THREE.InstancedMesh(leafClusterGeometry, treeMaterials[i % treeMaterials.length], 9); leaves.name = 'clustered autumn foliage';
    for (let k = 0; k < 9; k++) {
      const angle = k * 2.4 + random(), r = k === 0 ? 0 : 1.35 + random() * .9;
      dummy.position.set(Math.cos(angle) * r, (random() - .38) * 2.7, Math.sin(angle) * r * .72);
      dummy.rotation.set(random() * .4, random() * Math.PI, random() * .4);
      const leafScale = k === 0 ? 2.3 : 1.35 + random() * .55; dummy.scale.set(leafScale * 1.1, leafScale, leafScale); dummy.updateMatrix(); leaves.setMatrixAt(k, dummy.matrix);
    }
    leaves.instanceMatrix.needsUpdate = true; leaves.castShadow = true; leaves.receiveShadow = true; crown.add(leaves);
    trees.push({ crown, phase: random() * Math.PI * 2, sway: .012 + random() * .017, x, z, scale, reaction: 0 }); treeObstacles.push({ x, z, r: .62 * scale });
  }
  trunkInstances.instanceMatrix.needsUpdate = true; branchInstances.instanceMatrix.needsUpdate = true;

  // High, puffy 3D cumulus clouds drift on different wind bands.
  const cloudGeometry = new THREE.SphereGeometry(1, 16, 12), clouds = [];
  const cloudMats = [new THREE.MeshStandardMaterial({ color: '#fffdf8', roughness: 1 }), new THREE.MeshStandardMaterial({ color: '#f3f5f6', roughness: 1 })];
  for (let i = 0; i < 24; i++) {
    const layer = i % 3;
    const cloud = new THREE.Group(); cloud.name = 'floating cumulus cloud';
    cloud.position.set(-132 + random() * 264, 28 + layer * 8 + random() * 8, -130 + random() * 230); scene.add(cloud);
    const puffs = new THREE.InstancedMesh(cloudGeometry, cloudMats[i % 2], 8);
    for (let k = 0; k < 8; k++) {
      const angle = k / 8 * Math.PI * 2, puffScale = k === 0 ? 2.8 : 1.55 + random() * 1.25;
      dummy.position.set(k === 0 ? 0 : Math.cos(angle) * (2.5 + random() * 2.8), k === 0 ? .25 : random() * 1.25, k === 0 ? 0 : Math.sin(angle) * (1.3 + random() * 1.7));
      dummy.scale.set(puffScale * 1.35, puffScale * .62, puffScale * .85); dummy.rotation.set(random() * .2, random() * Math.PI, random() * .2); dummy.updateMatrix(); puffs.setMatrixAt(k, dummy.matrix);
    }
    puffs.instanceMatrix.needsUpdate = true; puffs.castShadow = false; cloud.add(puffs);
    clouds.push({ cloud, x: cloud.position.x, y: cloud.position.y, z: cloud.position.z, speed: (.28 + random() * .62) * (1 + layer * .35), phase: random() * Math.PI * 2, direction: random() < .5 ? 1 : -1, layer, shadowScale: .72 + random() * .65 });
  }
  const cloudShadowMaterial = new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vUv; void main(){vUv=uv;vec4 p=vec4(position,1.0);
      #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*p;}`,
    fragmentShader: 'varying vec2 vUv; void main(){float d=length((vUv-.5)*2.0);float a=(1.0-smoothstep(.08,1.0,d))*.105;gl_FragColor=vec4(.16,.22,.25,a);}',
    transparent: true, depthWrite: false,
  });
  const cloudShadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(22, 14), cloudShadowMaterial, clouds.length);
  cloudShadows.name = 'soft moving cloud shadows across the meadow'; cloudShadows.frustumCulled = false; cloudShadows.renderOrder = 1; scene.add(cloudShadows);
  const cloudMatrices = new THREE.Object3D();
  clouds.forEach((cloud, i) => { dummy.position.set(cloud.x * .46, -.305, cloud.z * .58 - 12); dummy.rotation.set(-Math.PI / 2, 0, cloud.phase); dummy.scale.setScalar(cloud.shadowScale); dummy.updateMatrix(); cloudShadows.setMatrixAt(i, dummy.matrix); });
  cloudShadows.instanceMatrix.needsUpdate = true;
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(1.4, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff1d4' })); sunDisc.name = 'soft late afternoon sun'; sunDisc.position.set(42, 46, -150); scene.add(sunDisc);

  // The single batched leaf instance set animates falling, tumbling leaves and wind gusts.
  const leafGeometry = makeLeafShape(THREE), leafMaterial = new THREE.MeshStandardMaterial({ color: '#e18a3c', roughness: .66, side: THREE.DoubleSide });
  const leafCount = 220, fallingLeaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, leafCount); fallingLeaves.name = 'wind-carried individual autumn leaves'; fallingLeaves.frustumCulled = false; scene.add(fallingLeaves);
  const leafData = [], leafPalette = ['#bd4e32', '#dc6c37', '#e3a83e', '#a94337', '#d28736'];
  for (let i = 0; i < leafCount; i++) {
    const data = { x: (random() - .5) * 90, y: random() * 24, z: -27 + (random() - .5) * 90, phase: random() * Math.PI * 2, speed: .55 + random() * 1.1, spin: (random() - .5) * 2.8, scale: .22 + random() * .22 };
    leafData.push(data); fallingLeaves.setColorAt(i, new THREE.Color(leafPalette[i % leafPalette.length]));
  }
  if (fallingLeaves.instanceColor) fallingLeaves.instanceColor.needsUpdate = true;
  const pollenCount = 380, pollenPositions = new Float32Array(pollenCount * 3), pollenData = [];
  for (let i = 0; i < pollenCount; i++) { pollenData.push({ x: (random() - .5) * 90, y: random() * 15, z: -28 + (random() - .5) * 85, phase: random() * Math.PI * 2 }); }
  const pollenGeometry = new THREE.BufferGeometry(); pollenGeometry.setAttribute('position', new THREE.BufferAttribute(pollenPositions, 3));
  const pollen = new THREE.Points(pollenGeometry, new THREE.PointsMaterial({ color: '#fff1c1', size: .055, transparent: true, opacity: .52, depthWrite: false, blending: THREE.AdditiveBlending })); pollen.name = 'sunlit pollen motes'; scene.add(pollen);

  const faunaMaterials = {
    birdBody: new THREE.MeshStandardMaterial({ color: '#455263', roughness: .75 }), wing: new THREE.MeshStandardMaterial({ color: '#303a49', roughness: .8 }), beak: new THREE.MeshStandardMaterial({ color: '#cf9552', roughness: .6 }),
    eye: new THREE.MeshStandardMaterial({ color: '#17191b', roughness: .35 }), deer: new THREE.MeshStandardMaterial({ color: '#986d49', roughness: .9 }), muzzle: new THREE.MeshStandardMaterial({ color: '#e2c8a4', roughness: .83 }), antler: new THREE.MeshStandardMaterial({ color: '#c4a77e', roughness: .8 }), hoof: new THREE.MeshStandardMaterial({ color: '#42382f', roughness: .92 }),
    rabbit: new THREE.MeshStandardMaterial({ color: '#d7c8ad', roughness: .9 }), squirrel: new THREE.MeshStandardMaterial({ color: '#a15c32', roughness: .87 }),
  };
  const birds = [];
  for (let i = 0; i < 7; i++) {
    const bird = addBird(THREE, scene, faunaMaterials, .72 + random() * .3); bird.name = 'flying meadow bird';
    const flight = { bird, phase: random() * Math.PI * 2, x: (random() - .5) * 30, y: 15 + random() * 12, z: -38 - random() * 30, speed: .65 + random() * .55, radius: 9 + random() * 11 };
    bird.position.set(flight.x + Math.sin(flight.phase) * flight.radius, flight.y + Math.sin(flight.phase) * 1.6, flight.z + Math.cos(flight.phase) * flight.radius * .44); birds.push(flight);
  }
  const perchedBirds = [];
  for (let i = 0; i < 7; i++) {
    const tree = trees[(i * 7 + 5) % trees.length], bird = addBird(THREE, scene, faunaMaterials, .55 + random() * .14, true); bird.name = 'perched songbird';
    const home = new THREE.Vector3(tree.x + (random() - .5) * 1.4, 5.6 * tree.scale, tree.z + (random() - .5) * 1.2);
    bird.position.copy(home); bird.rotation.y = random() * Math.PI * 2; perchedBirds.push({ bird, home, phase: random() * Math.PI * 2, flight: 0 });
  }
  const deer = [createDeer(THREE, scene, faunaMaterials, -15, -40, 1.08), createDeer(THREE, scene, faunaMaterials, 17, -52, .92)];
  const deerAi = deer.map(animal => ({ home: animal.position.clone(), phase: random() * Math.PI * 2, vx: 0, vz: 0 }));
  const rabbits = [createRabbit(THREE, scene, faunaMaterials, -8.5, 3.5, .78), createRabbit(THREE, scene, faunaMaterials, 9, -12, .72)];
  const rabbitHomes = rabbits.map(rabbit => rabbit.position.clone());
  const squirrel = createSquirrel(THREE, scene, faunaMaterials, -11, -5); squirrel.name = 'autumn squirrel among meadow plants';
  const butterflies = [];
  const butterflyMats = [new THREE.MeshStandardMaterial({ color: '#f4c877', roughness: .55, side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ color: '#e8a2a5', roughness: .55, side: THREE.DoubleSide })];
  for (let i = 0; i < 12; i++) {
    const root = new THREE.Group(); root.name = 'flower-seeking butterfly'; scene.add(root);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(.025, .16, 3, 5), faunaMaterials.eye); root.add(body);
    const wings = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.z = side * .015; root.add(pivot);
      const wing = new THREE.Mesh(new THREE.CircleGeometry(.16, 6), butterflyMats[i % butterflyMats.length]); wing.scale.set(1.15, .72, 1); wing.position.z = side * .045; pivot.add(wing); wings.push(pivot);
    }
    const butterfly = { root, wings, phase: random() * Math.PI * 2, x: (random() - .5) * 18, z: -8 - random() * 29, radius: 1.2 + random() * 2.3, speed: .35 + random() * .4 };
    root.position.set(butterfly.x + Math.sin(butterfly.phase) * butterfly.radius, 1.1 + (Math.sin(butterfly.phase) + 1) * .65, butterfly.z + Math.cos(butterfly.phase * .8) * butterfly.radius); butterflies.push(butterfly);
  }

  // A slim flowerbed border and stones anchor the path to the ground.
  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.5, 0), new THREE.MeshStandardMaterial({ color: '#8b8c75', roughness: .95 }), 90);
  for (let i = 0; i < 90; i++) {
    const t = random(), p = pathCurve.getPointAt(t), tangent = pathCurve.getTangentAt(t), side = random() < .5 ? -1 : 1, spread = 3.1 + random() * 2.8;
    dummy.position.set(p.x - tangent.z * spread * side, -.15, p.z + tangent.x * spread * side); dummy.scale.set(.25 + random() * .45, .12 + random() * .18, .26 + random() * .4); dummy.rotation.set(random(), random() * 6, random()); dummy.updateMatrix(); stones.setMatrixAt(i, dummy.matrix);
  }
  stones.name = 'scattered meadow path stones'; stones.instanceMatrix.needsUpdate = true; scene.add(stones);

  const returnArch = new THREE.Group(); returnArch.position.set(0, 0, 88); scene.add(returnArch);
  const archMat = new THREE.MeshPhysicalMaterial({ color: '#d6dedc', emissive: '#7ba899', emissiveIntensity: .18, roughness: .25, metalness: .36, clearcoat: .8 });
  for (const x of [-2.35, 2.35]) {
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(.27, .43, 7.7, 10), archMat); pier.position.set(x, 3.85, 0); pier.castShadow = true; returnArch.add(pier);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(.56, 1), archMat); crystal.position.set(x, 8, 0); returnArch.add(crystal);
  }
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(5.2, .38, .56), archMat); archTop.position.y = 7.95; returnArch.add(archTop);
  const archGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.05, 7.2), new THREE.MeshBasicMaterial({ color: '#ffe0bb', transparent: true, opacity: .15, side: THREE.DoubleSide, depthWrite: false })); archGlow.position.set(0, 3.85, -.08); returnArch.add(archGlow);
  const archAura = createAura(THREE, returnArch, { name: 'autumn museum return arch', color: '#f4a66e', accent: '#fff0c6', radius: 2.35, intensity: 24, distance: 20, particles: 48, beam: true, beamLength: 13, beamDirection: -1 }); archAura.root.position.set(0, 3.85, 0);
  const archRing = new THREE.Mesh(new THREE.TorusGeometry(2.18, .065, 10, 56), new THREE.MeshPhysicalMaterial({ color: '#f7d4a3', emissive: '#ba7145', emissiveIntensity: .45, roughness: .18, metalness: .35 })); archRing.name = 'autumn return portal energy ring'; archRing.position.set(0, 3.85, -.14); returnArch.add(archRing);

  const animalBounds = [
    ...deer.map(d => ({ x: d.position.x, z: d.position.z, r: 1.7 })),
    ...rabbits.map(r => ({ x: r.position.x, z: r.position.z, r: .58 })),
    { x: squirrel.position.x, z: squirrel.position.z, r: .5 },
  ];
  const flowerRuntimeCounts = new Uint16Array(flowerColors.length);
  const flowerInteraction = new Float32Array(flowerPositions.length);
  
  function getNearbyInteraction(position) {
    if (!position) return null;
    let nearest = null;
    const consider = (kind, label, x, z, radius, target = null) => {
      const distance = Math.hypot(position.x - x, position.z - z);
      if (distance <= radius && (!nearest || distance < nearest.distance)) nearest = { kind, label, distance, target };
    };
    trees.forEach((tree, index) => consider('tree', 'A quiet old tree — press E to stir its leaves', tree.x, tree.z, 2.7, index));
    for (let i = 0; i < flowerPositions.length; i++) { const f = flowerPositions[i]; consider('flower', 'Wildflowers sway in the breeze — press E to greet them', f[0], f[2], 1.8, i); }
    perchedBirds.forEach((bird, index) => consider('perchedBird', 'A songbird rests nearby — press E to watch it take flight', bird.home.x, bird.home.z, 3.2, index));
    deer.forEach((animal, index) => consider('deer', 'The deer notices you — press E to offer a gentle greeting', animal.position.x, animal.position.z, 4.2, index));
    rabbits.forEach((animal, index) => consider('rabbit', 'A meadow rabbit is nearby — press E to say hello', animal.position.x, animal.position.z, 2.8, index));
    consider('squirrel', 'A curious squirrel watches from the grass — press E to greet it', squirrel.position.x, squirrel.position.z, 2.6, 0);
    butterflies.forEach((animal, index) => consider('butterfly', 'A butterfly dances nearby — press E to follow its flight', animal.root.position.x, animal.root.position.z, 1.8, index));
    return nearest;
  }
  function getNearestBirdDistance(position) {
    if (!position) return 80;
    let nearest = 80;
    for (const { bird } of birds) nearest = Math.min(nearest, bird.position.distanceTo(position));
    for (const perch of perchedBirds) nearest = Math.min(nearest, perch.bird.position.distanceTo(position));
    return nearest;
  }
  function getNearestWildlifeDistance(position) {
    if (!position) return 80;
    let nearest = Infinity;
    for (const animal of deer) nearest = Math.min(nearest, Math.hypot(position.x - animal.position.x, position.z - animal.position.z));
    for (const animal of rabbits) nearest = Math.min(nearest, Math.hypot(position.x - animal.position.x, position.z - animal.position.z));
    nearest = Math.min(nearest, Math.hypot(position.x - squirrel.position.x, position.z - squirrel.position.z));
    for (const butterfly of butterflies) nearest = Math.min(nearest, Math.hypot(position.x - butterfly.root.position.x, position.z - butterfly.root.position.z));
    return nearest;
  }
  function interact(position) {
    const nearby = getNearbyInteraction(position);
    if (!nearby) return null;
    if (nearby.kind === 'tree') trees[nearby.target].reaction = 1;
    if (nearby.kind === 'flower') flowerInteraction[nearby.target] = 1.6;
    if (nearby.kind === 'deer') deerAi[nearby.target].greet = 1.8;
    if (nearby.kind === 'rabbit') rabbits[nearby.target].hop = 1;
    if (nearby.kind === 'squirrel') squirrel.userData.alert = 1;
    if (nearby.kind === 'butterfly') butterflies[nearby.target].flutter = 1.5;
    if (nearby.kind === 'perchedBird') perchedBirds[nearby.target].flight = Math.max(perchedBirds[nearby.target].flight, .2);
    return nearby;
  }
  function smoothToward(current, target, rate, dt) { return current + (target - current) * (1 - Math.exp(-rate * dt)); }
  const collides = (x, z, radius = .38) => Math.abs(x) > 108 - radius || Math.abs(z) > 108 - radius || treeObstacles.some(o => Math.hypot(x - o.x, z - o.z) < o.r + radius) || animalBounds.some(o => Math.hypot(x - o.x, z - o.z) < o.r + radius);
  let reducedEffects = false, activeLeafCount = leafCount, activePollenCount = pollenCount;
  function setReducedEffects(enabled) {
    reducedEffects = Boolean(enabled); archAura.setReducedEffects(reducedEffects);
    activeLeafCount = reducedEffects ? Math.floor(leafCount * .42) : leafCount; fallingLeaves.count = activeLeafCount;
    activePollenCount = reducedEffects ? Math.floor(pollenCount * .4) : pollenCount; pollen.geometry.setDrawRange(0, activePollenCount);
    sunRayMaterial.uniforms.uIntensity.value = reducedEffects ? .035 : .08;
  }
  function update(dt, time, visitorPosition = null) {
    sunRayMaterial.uniforms.uTime.value = time;
    const motionTime = reducedEffects ? time * .5 : time;
    const broadWind = Math.sin(motionTime * .19) * .3 + Math.sin(motionTime * .073 + 1.8) * .24 + Math.sin(motionTime * .037 + 4.3) * .18;
    const gustBursts = Math.pow(Math.max(0, Math.sin(motionTime * .115 + .8)), 7) * .58 + Math.pow(Math.max(0, Math.sin(motionTime * .071 + 3.1)), 9) * .48;
    const gust = broadWind + gustBursts;
    if (grassMaterial.userData.windShader) grassMaterial.userData.windShader.uniforms.uWindTime.value = motionTime;
    const visitorX = visitorPosition?.x ?? 10000, visitorZ = visitorPosition?.z ?? 10000;
    flowerRuntimeCounts.fill(0);
    for (let flowerIndex = 0; flowerIndex < flowerPositions.length; flowerIndex++) {
      const [x, y, z, phase, scale, colorIndex] = flowerPositions[flowerIndex], instance = flowerRuntimeCounts[colorIndex]++;
      const near = visitorPosition ? Math.max(0, 1 - Math.hypot(visitorX - x, visitorZ - z) / 3.4) : 0, pulse = flowerInteraction[flowerIndex];
      flowerInteraction[flowerIndex] = Math.max(0, pulse - dt);
      const lean = Math.sin(motionTime * .86 + phase * 2.1) * .085 + gust * .055 + near * .2 + pulse * .32, stemIndex = flowerOffsets[colorIndex] + instance;
      dummy.position.set(x + lean * .21, y + .21 * scale, z); dummy.rotation.set(.02 * Math.sin(phase), phase, lean); dummy.scale.setScalar(scale); dummy.updateMatrix(); flowerStemMesh.setMatrixAt(stemIndex, dummy.matrix);
      dummy.position.set(x + lean * .44, y + .48 * scale, z); dummy.rotation.set(.08 * Math.sin(phase), phase, lean); dummy.scale.setScalar(scale); dummy.updateMatrix(); flowers[colorIndex].setMatrixAt(instance, dummy.matrix);
    }
    flowerStemMesh.instanceMatrix.needsUpdate = true; flowers.forEach(mesh => { mesh.instanceMatrix.needsUpdate = true; });
    for (const tree of trees) {
      const { crown, phase, sway } = tree, near = visitorPosition ? Math.max(0, 1 - Math.hypot(visitorX - tree.x, visitorZ - tree.z) / 4.8) : 0;
      tree.reaction = Math.max(0, tree.reaction - dt * .65);
      crown.rotation.z = Math.sin(motionTime * (.43 + sway * 3) + phase) * sway * 2.1 + gust * sway + Math.sin(motionTime * 8 + phase) * (.025 * near + .08 * tree.reaction);
      crown.rotation.x = Math.cos(motionTime * .37 + phase) * sway * 1.5 + .02 * near;
    }
    for (let cloudIndex = 0; cloudIndex < clouds.length; cloudIndex++) {
      const { cloud, x, y, z, speed, phase, direction, layer, shadowScale } = clouds[cloudIndex];
      const width = 264;
      cloud.position.x = ((((x + direction * speed * motionTime + width / 2) % width) + width) % width) - width / 2;
      cloud.position.z = z + Math.sin(motionTime * .075 + phase) * .9; cloud.position.y = y + Math.sin(motionTime * .08 + phase) * .55;
      const shadowX = cloud.position.x * (.44 + layer * .045) + Math.sin(motionTime * .045 + phase) * 5;
      const shadowZ = cloud.position.z * .56 - 12 + Math.cos(motionTime * .038 + phase) * 4;
      cloudMatrices.position.set(shadowX, -.305 + cloudIndex * .00001, shadowZ); cloudMatrices.rotation.set(-Math.PI / 2, 0, phase + motionTime * direction * .006); cloudMatrices.scale.setScalar(shadowScale); cloudMatrices.updateMatrix(); cloudShadows.setMatrixAt(cloudIndex, cloudMatrices.matrix);
    }
    cloudShadows.instanceMatrix.needsUpdate = true;
    sunRayMaterial.uniforms.uIntensity.value = (reducedEffects ? .035 : .08) * (.78 + .22 * Math.sin(motionTime * .09 + .5));
    const leafMatrix = new THREE.Matrix4(), leafPosition = new THREE.Vector3(), leafScale = new THREE.Vector3(), leafQuat = new THREE.Quaternion(), leafEuler = new THREE.Euler();
    for (let i = 0; i < activeLeafCount; i++) {
      const leaf = leafData[i], fall = (((leaf.y - leaf.speed * motionTime + 120) % 25) + 25) % 25;
      const swirl = visitorPosition && i < 18 ? Math.max(0, 1 - Math.hypot(visitorX - leaf.x, visitorZ - leaf.z) / 18) : 0;
      const swirlAngle = motionTime * (1.0 + (i % 5) * .08) + leaf.phase;
      const swirlX = swirl * Math.cos(swirlAngle) * 2.2, swirlZ = swirl * Math.sin(swirlAngle) * 2.2;
      leafPosition.set(leaf.x + Math.sin(motionTime * .48 + leaf.phase) * (2.2 + Math.abs(gust) * 2) + swirlX, .25 + fall + swirl * (1 + Math.sin(swirlAngle * .8)) * 1.7, leaf.z + Math.cos(motionTime * .28 + leaf.phase) * 1.7 + swirlZ);
      leafEuler.set(Math.sin(motionTime * 1.1 + leaf.phase) * .9, motionTime * leaf.spin + leaf.phase, Math.cos(motionTime * .82 + leaf.phase) * 1.15);
      leafQuat.setFromEuler(leafEuler); leafScale.set(leaf.scale * (1 + .15 * Math.sin(motionTime + leaf.phase)), leaf.scale * 1.2, leaf.scale * .1);
      leafMatrix.compose(leafPosition, leafQuat, leafScale); fallingLeaves.setMatrixAt(i, leafMatrix);
    }
    fallingLeaves.instanceMatrix.needsUpdate = true;
    const pollenAttr = pollenGeometry.attributes.position;
    for (let i = 0; i < activePollenCount; i++) {
      const p = pollenData[i], a = p.phase + motionTime * .12;
      pollenAttr.array[i * 3] = p.x + Math.sin(a) * 1.1 + gust * .32;
      pollenAttr.array[i * 3 + 1] = .3 + (((p.y + Math.sin(motionTime * .18 + p.phase) * .6) % 15) + 15) % 15;
      pollenAttr.array[i * 3 + 2] = p.z + Math.cos(a * .8) * .85;
    }
    pollenAttr.needsUpdate = true;
    for (const { bird, phase, x, y, z, speed, radius } of birds) {
      const angle = motionTime * speed + phase, baseX = x + Math.sin(angle) * radius, baseY = y + Math.sin(motionTime * .9 + phase) * 1.6, baseZ = z + Math.cos(angle) * radius * .44;
      const awayX = baseX - visitorX, awayZ = baseZ - visitorZ, distance = Math.hypot(awayX, awayZ), avoid = visitorPosition ? Math.max(0, 1 - distance / 18) : 0, len = Math.max(distance, .001);
      const targetX = baseX + awayX / len * avoid * 5, targetY = baseY + avoid * 2.3, targetZ = baseZ + awayZ / len * avoid * 5;
      const oldX = bird.position.x, oldZ = bird.position.z; bird.position.x = smoothToward(oldX, targetX, 1.3, dt); bird.position.y = smoothToward(bird.position.y, targetY, 1.3, dt); bird.position.z = smoothToward(oldZ, targetZ, 1.3, dt);
      const vx = (bird.position.x - oldX) / Math.max(dt, .001), vz = (bird.position.z - oldZ) / Math.max(dt, .001); bird.rotation.y = Math.atan2(-vz, vx);
      bird.userData.wings.forEach((wing, i) => { wing.rotation.x = (i ? -1 : 1) * Math.sin(motionTime * 10 + phase) * .53; });
    }
    for (let i = 0; i < deer.length; i++) {
      const animal = deer[i], ai = deerAi[i], phase = motionTime * .5 + ai.phase;
      const dx = animal.position.x - visitorX, dz = animal.position.z - visitorZ, distance = Math.hypot(dx, dz), fear = visitorPosition ? Math.max(0, 1 - distance / 10) : 0;
      const wanderX = Math.sin(phase) * .19, wanderZ = Math.cos(phase * .72) * .14;
      const fleeX = distance > .001 ? dx / distance * .72 : 0, fleeZ = distance > .001 ? dz / distance * .72 : -1;
      ai.vx = smoothToward(ai.vx, wanderX + fleeX * fear, 1.25, dt); ai.vz = smoothToward(ai.vz, wanderZ + fleeZ * fear, 1.25, dt);
      const nextX = animal.position.x + ai.vx * dt, nextZ = animal.position.z + ai.vz * dt;
      if (Math.hypot(nextX - ai.home.x, nextZ - ai.home.z) < 9) { animal.position.x = nextX; animal.position.z = nextZ; }
      const speed = Math.hypot(ai.vx, ai.vz); if (speed > .025) animal.rotation.y = Math.atan2(-ai.vz, ai.vx);
      const lookX = visitorX - animal.position.x, lookZ = visitorZ - animal.position.z, worldYaw = Math.atan2(-lookZ, lookX);
      const lookOffset = visitorPosition && distance < 24 ? Math.atan2(Math.sin(worldYaw - animal.rotation.y), Math.cos(worldYaw - animal.rotation.y)) : Math.sin(motionTime * .8 + i) * .16;
      animal.userData.head.rotation.y = smoothToward(animal.userData.head.rotation.y, lookOffset, 2.4, dt);
      const greet = ai.greet || 0; ai.greet = Math.max(0, greet - dt);
      animal.userData.head.rotation.x = Math.sin(motionTime * 1.5 + ai.phase) * .025 - (greet > 0 ? .2 * Math.sin((1.8 - greet) * 3) : 0);
      animal.userData.legs.forEach((leg, j) => { leg.rotation.z = Math.sin(motionTime * (3 + speed * 5) + (j % 2) * Math.PI + i) * (.035 + Math.min(speed, .8) * .11); });
    }
    rabbits.forEach((rabbit, i) => {
      const phase = motionTime * .6 + i * 2.2, home = rabbitHomes[i], dx = rabbit.position.x - visitorX, dz = rabbit.position.z - visitorZ, distance = Math.hypot(dx, dz), fear = visitorPosition ? Math.max(0, 1 - distance / 5) : 0;
      const hop = rabbit.hop || 0; rabbit.hop = Math.max(0, hop - dt);
      if (fear > 0) {
        const len = Math.max(distance, .001); rabbit.position.x += dx / len * fear * dt * .6; rabbit.position.z += dz / len * fear * dt * .6;
        const homeDistance = Math.hypot(rabbit.position.x - home.x, rabbit.position.z - home.z);
        if (homeDistance > 2.2) { rabbit.position.x = home.x + (rabbit.position.x - home.x) / homeDistance * 2.2; rabbit.position.z = home.z + (rabbit.position.z - home.z) / homeDistance * 2.2; }
      }
      else { rabbit.position.x = smoothToward(rabbit.position.x, home.x, .12, dt); rabbit.position.z = smoothToward(rabbit.position.z, home.z, .12, dt); }
      rabbit.position.y = .08 + Math.max(0, Math.sin(phase)) * .07 + (hop > 0 ? Math.sin((1 - hop) * Math.PI) * .22 : 0); rabbit.userData.head.rotation.y = Math.sin(motionTime * .65 + i) * .2;
      rabbit.userData.ears.forEach((ear, j) => { ear.rotation.z = -.16 + Math.sin(motionTime * 1.6 + i + j) * .06 + fear * .12; });
    });
    squirrel.userData.alert = Math.max(0, (squirrel.userData.alert || 0) - dt);
    squirrel.position.x = smoothToward(squirrel.position.x, -11 + (squirrel.userData.alert > 0 ? -.45 : 0), .2, dt);
    squirrel.rotation.y = Math.sin(motionTime * .4) * .16 + (squirrel.userData.alert > 0 ? -.25 : 0);
    squirrel.userData.tail.rotation.z = Math.sin(motionTime * 1.5) * .08 + (squirrel.userData.alert > 0 ? -.18 : 0);
    for (const butterfly of butterflies) {
      const { root, wings, phase, x, z, radius, speed } = butterfly;
      const baseX = x + Math.sin(motionTime * speed + phase) * radius, baseZ = z + Math.cos(motionTime * speed * .8 + phase) * radius;
      const awayX = baseX - visitorX, awayZ = baseZ - visitorZ, distance = Math.hypot(awayX, awayZ), avoid = visitorPosition ? Math.max(0, 1 - distance / 6) : 0;
      const targetX = baseX + (distance > .001 ? awayX / distance * avoid * 2.4 : 0), targetZ = baseZ + (distance > .001 ? awayZ / distance * avoid * 2.4 : 0);
      root.position.x = smoothToward(root.position.x, targetX, 1.8, dt); root.position.z = smoothToward(root.position.z, targetZ, 1.8, dt);
      butterfly.flutter = Math.max(0, (butterfly.flutter || 0) - dt);
      root.position.y = 1.1 + (Math.sin(motionTime * 1.4 + phase) + 1) * .65 + avoid * .8 + (butterfly?.flutter || 0) * .2;
      root.rotation.y = Math.atan2(targetX - baseX, targetZ - baseZ) + Math.sin(motionTime * speed + phase) * .35;
      wings.forEach((wing, j) => { wing.rotation.y = (j ? -1 : 1) * (.35 + Math.abs(Math.sin(motionTime * 8 + phase)) * .8); });
    }
    for (const perch of perchedBirds) {
      const d = Math.hypot(visitorX - perch.home.x, visitorZ - perch.home.z), shouldFlee = visitorPosition && d < 12 ? 1 : 0;
      perch.flight = smoothToward(perch.flight, shouldFlee, .42, dt);
      perch.bird.position.set(perch.home.x + Math.sin(motionTime * .75 + perch.phase) * perch.flight * 3.5, perch.home.y + perch.flight * (4.2 + Math.sin(motionTime * 4 + perch.phase) * .3), perch.home.z + Math.cos(motionTime * .75 + perch.phase) * perch.flight * 3.5);
      perch.bird.rotation.y += (perch.flight * (dt * 1.5)); perch.bird.userData.wings.forEach((wing, j) => { wing.rotation.x = (j ? -1 : 1) * perch.flight * Math.sin(motionTime * 10 + perch.phase) * .5; });
    }
    archAura.update(dt, time); archRing.rotation.z = Math.sin(time * .22) * .06; archRing.material.emissiveIntensity = .35 + Math.sin(time * .8) * .08;
    warmFill.intensity = 30 + Math.sin(time * .32) * 4;
  }
  const getPathFrame = t => {
    const point = pathCurve.getPointAt(THREE.MathUtils.clamp(t, 0, 1));
    const tangent = pathCurve.getTangentAt(THREE.MathUtils.clamp(t, 0, 1)).normalize();
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    return { point, tangent, normal };
  };
  return { scene, update, collides, setReducedEffects, activatePortal: archAura.activate, getNearbyInteraction, getNearestBirdDistance, getNearestWildlifeDistance, interact, getPathFrame, pathLength: pathCurve.getLength(), treeCount: trees.length, cloudCount: clouds.length, cloudLayerCount: 3, leafCount, pollenCount };
}
