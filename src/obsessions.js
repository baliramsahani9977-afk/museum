import { createAura } from './aura.js';

const MUSEUM_ORB_POSITION = Object.freeze({ x: 20.5, y: 3.2, z: -32.2 });

function worldLabel(THREE, title, subtitle = '') {
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas');
  if (!canvas) return new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshBasicMaterial({ color: '#e9d6aa', side: THREE.DoubleSide }));
  canvas.width = 1024; canvas.height = 256;
  const ctx = canvas.getContext('2d'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f3d9a1'; ctx.shadowColor = '#efce8b'; ctx.shadowBlur = 18;
  ctx.font = '600 60px Georgia, serif'; ctx.fillText(title, 512, 77, 980);
  if (subtitle) { ctx.shadowBlur = 5; ctx.fillStyle = '#fff6e8'; ctx.font = '24px Georgia, serif'; ctx.fillText(subtitle, 512, 183, 980); }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(16, 3.5), new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
}

function addBox(THREE, parent, name, material, size, position, rotationY = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.name = name; mesh.position.set(...position); mesh.rotation.y = rotationY;
  mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}

function addSectionSign(THREE, scene, materials, title, subtitle, x, z, width = 20) {
  addBox(THREE, scene, `${title} floating brass sign`, materials.gold, [width, .16, .32], [x, 11.9, z]);
  const label = worldLabel(THREE, title, subtitle); label.name = `${title} exhibition sign`; label.scale.set(width / 16, width / 16, 1); label.position.set(x, 13.55, z + .03); scene.add(label);
}

function createPhotoStand(THREE, scene, materials, id, x, z, rotationY = 0, highlight = false) {
  const stand = new THREE.Group(); stand.name = `Empty photo display stand ${id}`; stand.position.set(x, 0, z); stand.rotation.y = rotationY; scene.add(stand);
  const gold = highlight ? materials.highlightGold : materials.gold;
  addBox(THREE, stand, `Display ${id} weighted marble foot`, materials.marble, [2.25, .34, 1.65], [0, .2, 0]);
  addBox(THREE, stand, `Display ${id} brass foot inlay`, gold, [1.92, .08, 1.36], [0, .4, 0]);
  addBox(THREE, stand, `Display ${id} pedestal column`, materials.pedestal, [.34, 1.45, .38], [0, 1.12, -.1]);
  // Each frame is built to the photo's own aspect ratio. The bounds are large
  // enough for a monumental portrait while still keeping generous walkways.
  const rail = .2, fy = 5.12, fz = .1, maxW = 5.4, maxH = 7.7;
  const backing = addBox(THREE, stand, `Display ${id} frame backing`, materials.backing, [4.5, 7.7, .3], [0, fy, -.12]);
  const rails = [
    addBox(THREE, stand, `Display ${id} left frame rail`, gold, [rail, 7.9, .25], [-2.3, fy, fz]),
    addBox(THREE, stand, `Display ${id} right frame rail`, gold, [rail, 7.9, .25], [2.3, fy, fz]),
    addBox(THREE, stand, `Display ${id} top frame rail`, gold, [4.7, rail, .25], [0, 9.07, fz]),
    addBox(THREE, stand, `Display ${id} bottom frame rail`, gold, [4.7, rail, .25], [0, 1.17, fz])
  ];
  function sizeFrame(width, height) {
    const fw = width + rail * 2, fh = height + rail * 2;
    backing.geometry.dispose(); backing.geometry = new THREE.BoxGeometry(fw + .18, fh + .18, .3);
    // Leave a narrow dark mat between the photo edge and the metal rail so
    // edge filtering can never hide or cut into a photo's outer pixels.
    const photoInset = .035;
    rails[0].geometry.dispose(); rails[0].geometry = new THREE.BoxGeometry(rail, fh, .25); rails[0].position.set(-width / 2 - rail / 2 - photoInset, fy, fz);
    rails[1].geometry.dispose(); rails[1].geometry = new THREE.BoxGeometry(rail, fh, .25); rails[1].position.set(width / 2 + rail / 2 + photoInset, fy, fz);
    rails[2].geometry.dispose(); rails[2].geometry = new THREE.BoxGeometry(fw, rail, .25); rails[2].position.set(0, fy + height / 2 + rail / 2 + photoInset, fz);
    rails[3].geometry.dispose(); rails[3].geometry = new THREE.BoxGeometry(fw, rail, .25); rails[3].position.set(0, fy - height / 2 - rail / 2 - photoInset, fz);
  }
  const placeholderMaterial = new THREE.MeshStandardMaterial({ color: '#282a2b', roughness: .62, metalness: .08, side: THREE.DoubleSide });
  const placeholder = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 7.3), placeholderMaterial);
  placeholder.name = `Empty image surface ${id}`; placeholder.position.set(0, fy, .045); stand.add(placeholder);
  const innerLine = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 7.2), new THREE.MeshBasicMaterial({ color: '#48433a', transparent: true, opacity: .32, side: THREE.DoubleSide }));
  innerLine.name = `Empty frame inset ${id}`; innerLine.position.set(0, fy, .048); stand.add(innerLine);
  sizeFrame(4.1, 7.3);
  // Unique, discreet identification plate beneath every empty frame.
  addBox(THREE, stand, `Display ${id} identification plate`, gold, [2.15, .42, .09], [0, .72, .37]);
  const plate = worldLabel(THREE, id, 'PHOTOGRAPH'); plate.name = `Display label ${id}`; plate.scale.set(.12, .12, 1); plate.position.set(0, .72, .425); stand.add(plate);
  // One focused, non-shadowing spotlight per frame; the hall's directional
  // light supplies the shared real shadow pass without multiplying shadow maps.
  const spot = new THREE.SpotLight('#ffe6bc', highlight ? 150 : 115, 20, .52, .78, 2);
  spot.name = `Focused photo spotlight ${id}`; spot.position.set(0, 10.15, .75); spot.target.position.set(0, 5.1, 0); spot.castShadow = false;
  stand.add(spot, spot.target);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.12, .34, .36, 12), materials.gold);
  lamp.name = `Visible frame lamp ${id}`; lamp.position.set(0, 10.12, .73); lamp.rotation.x = Math.PI / 2; stand.add(lamp);
  const record = {
    id, group: stand, image: null, photoSource: null, placeholder,
    setImage(image) {
      if (!image) {
        placeholder.material.map = null; placeholder.material.color.set('#282a2b'); placeholder.material.needsUpdate = true;
        placeholder.geometry.dispose(); placeholder.geometry = new THREE.PlaneGeometry(4.1, 7.3);
        innerLine.geometry.dispose(); innerLine.geometry = new THREE.PlaneGeometry(4.0, 7.2); innerLine.visible = true;
        sizeFrame(4.1, 7.3); record.image = null; return;
      }
      const texture = typeof image === 'string' ? new THREE.TextureLoader().load(image) : image;
      const apply = () => {
        const source = texture.image, aspect = source?.naturalWidth && source?.naturalHeight ? source.naturalWidth / source.naturalHeight : source?.width && source?.height ? source.width / source.height : 4.1 / 7.3;
        let width = maxW, height = width / aspect;
        if (height > maxH) { height = maxH; width = height * aspect; }
        sizeFrame(width, height);
        placeholder.geometry.dispose(); placeholder.geometry = new THREE.PlaneGeometry(width, height);
        innerLine.geometry.dispose(); innerLine.geometry = new THREE.PlaneGeometry(Math.max(.1, width - .1), Math.max(.1, height - .1));
        innerLine.visible = false;
        texture.colorSpace = THREE.SRGBColorSpace; placeholder.material.map = texture; placeholder.material.color.set('#ffffff'); placeholder.material.needsUpdate = true; record.image = image;
      };
      if (typeof image === 'string' && texture.image && !texture.image.complete) texture.image.addEventListener('load', apply, { once: true }); else apply();
    }
  };
  return record;
}

export function createObsessionOrb(THREE, parent, position = MUSEUM_ORB_POSITION) {
  const group = new THREE.Group(); group.name = 'Things I Am Obsessed With destination orb'; group.position.set(position.x, position.y, position.z); parent.add(group);
  const coreMaterial = new THREE.MeshPhysicalMaterial({ color: '#f4dfad', emissive: '#b88942', emissiveIntensity: .72, roughness: .12, metalness: .34, clearcoat: 1, clearcoatRoughness: .05 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(.76, 36, 28), coreMaterial); core.name = 'Things I Am Obsessed With orb core'; core.castShadow = true; group.add(core);
  const haloMaterial = new THREE.MeshStandardMaterial({ color: '#efd18b', emissive: '#a67730', emissiveIntensity: .36, metalness: .76, roughness: .22 });
  for (const tilt of [[Math.PI / 2.15, 0, .12], [.3, .55, -.4]]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(1.08, .035, 10, 64), haloMaterial); ring.rotation.set(...tilt); group.add(ring); }
  const label = worldLabel(THREE, 'THINGS I AM OBSESSED WITH', 'A LITTLE BIRTHDAY GIFT MADE FOR YOU'); label.name = '3D inscription: THINGS I AM OBSESSED WITH'; label.scale.set(.38, .38, 1); label.position.set(0, 1.62, 0); group.add(label);
  const aura = createAura(THREE, group, { name: 'Things I Am Obsessed With orb aura', color: '#f2d29a', accent: '#fff3d8', radius: .9, intensity: 21, distance: 14, particles: 46 });
  return { group, core, activate: aura.activate, setReducedEffects: aura.setReducedEffects, update(dt, time, hovered = false) { aura.update(dt, time); core.scale.setScalar(1 + Math.sin(time * 1.25) * .035 + (hovered ? .06 : 0)); coreMaterial.emissiveIntensity = .72 + aura.activation * .8 + (hovered ? .24 : 0); group.rotation.y = Math.sin(time * .25) * .05; } };
}

export function buildObsessionGallery(THREE) {
  const scene = new THREE.Scene(); scene.name = 'Things I Am Obsessed With Photography Exhibition';
  scene.background = new THREE.Color('#171719'); scene.fog = new THREE.FogExp2('#b8aa94', .0009);
  if (typeof document !== 'undefined') {
    const envCanvas = document.createElement('canvas'); envCanvas.width = 768; envCanvas.height = 384;
    const env = envCanvas.getContext('2d'), gradient = env.createLinearGradient(0, 0, 0, 384);
    gradient.addColorStop(0, '#25262a'); gradient.addColorStop(.46, '#6f6253'); gradient.addColorStop(.7, '#ddd0b7'); gradient.addColorStop(1, '#39363a');
    env.fillStyle = gradient; env.fillRect(0, 0, 768, 384);
    for (const x of [70, 190, 310, 430, 550, 670]) { env.fillStyle = 'rgba(255,229,183,.88)'; env.fillRect(x, 108, 18, 55); env.fillStyle = 'rgba(255,218,157,.28)'; env.fillRect(x - 22, 92, 62, 96); }
    const reflections = new THREE.CanvasTexture(envCanvas); reflections.mapping = THREE.EquirectangularReflectionMapping; reflections.colorSpace = THREE.SRGBColorSpace; scene.environment = reflections;
  }
  const materials = {
    marble: new THREE.MeshStandardMaterial({ color: '#d9d0c0', roughness: .24, metalness: .1 }),
    gold: new THREE.MeshStandardMaterial({ color: '#b99554', roughness: .27, metalness: .68, emissive: '#362711', emissiveIntensity: .16 }),
    highlightGold: new THREE.MeshStandardMaterial({ color: '#e3bd72', roughness: .22, metalness: .76, emissive: '#725025', emissiveIntensity: .24 }),
    pedestal: new THREE.MeshStandardMaterial({ color: '#57524a', roughness: .32, metalness: .35 }),
    backing: new THREE.MeshStandardMaterial({ color: '#201f20', roughness: .38, metalness: .18 }),
    wall: new THREE.MeshStandardMaterial({ color: '#343235', roughness: .68, metalness: .12 }),
    inset: new THREE.MeshStandardMaterial({ color: '#222124', roughness: .54, metalness: .2 }),
    floor: new THREE.MeshStandardMaterial({ color: '#8c8478', roughness: .28, metalness: .16 }),
    ceiling: new THREE.MeshStandardMaterial({ color: '#28272a', roughness: .46, metalness: .18 }),
    light: new THREE.MeshBasicMaterial({ color: '#ffe5b0' })
  };
  const hemi = new THREE.HemisphereLight('#fff0db', '#39343a', 1.35); scene.add(hemi);
  const directional = new THREE.DirectionalLight('#fff0d5', 2.15); directional.position.set(-26, 34, 42); directional.castShadow = true;
  directional.shadow.mapSize.set(2048, 2048); directional.shadow.camera.left = -74; directional.shadow.camera.right = 74; directional.shadow.camera.top = 116; directional.shadow.camera.bottom = -116; directional.shadow.camera.near = 1; directional.shadow.camera.far = 190; directional.shadow.bias = -.0002; directional.shadow.normalBias = .025; scene.add(directional);
  const warmLight = new THREE.PointLight('#f6dbad', 190, 150, 1.6); warmLight.position.set(0, 17, 3); scene.add(warmLight);
  const coolFill = new THREE.PointLight('#b9c8df', 70, 110, 1.8); coolFill.position.set(0, 14, -57); scene.add(coolFill);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(130, 220), materials.floor); floor.name = 'Polished stone exhibition floor'; floor.rotation.x = -Math.PI / 2; floor.position.set(0, -.28, -2); floor.receiveShadow = true; scene.add(floor);
  const entryWalk = new THREE.Mesh(new THREE.PlaneGeometry(34, 22), materials.floor); entryWalk.name = 'Grand entrance approach floor'; entryWalk.rotation.x = -Math.PI / 2; entryWalk.position.set(0, -.28, 111); entryWalk.receiveShadow = true; scene.add(entryWalk);
  // Fine brass floor lines set the room's long perspective and section rhythm.
  for (let x = -60; x <= 60; x += 15) addBox(THREE, scene, 'Brass floor division', materials.gold, [.045, .018, 214], [x, .006, -2]);
  for (let z = -98; z <= 94; z += 24) addBox(THREE, scene, 'Brass floor division', materials.gold, [124, .018, .045], [0, .008, z]);
  // Long walls, a 32 m coffered ceiling, and repeated marble pilasters.
  addBox(THREE, scene, 'Left exhibition hall wall', materials.wall, [1.4, 32, 214], [-64, 15.5, -2]);
  addBox(THREE, scene, 'Right exhibition hall wall', materials.wall, [1.4, 32, 214], [64, 15.5, -2]);
  addBox(THREE, scene, 'Grand final gallery wall', materials.wall, [128, 32, 1.4], [0, 15.5, -112]);
  addBox(THREE, scene, 'Entrance gallery left facade', materials.wall, [48, 23, 1.4], [-40, 11.5, 103]);
  addBox(THREE, scene, 'Entrance gallery right facade', materials.wall, [48, 23, 1.4], [40, 11.5, 103]);
  addBox(THREE, scene, 'Entrance gallery lintel', materials.marble, [34, 5, 1.4], [0, 26, 103]);
  addBox(THREE, scene, 'High coffered exhibition ceiling', materials.ceiling, [128, 1.6, 214], [0, 32, -2]);
  for (const z of [-92, -60, -28, 4, 36, 68, 96]) {
    for (const x of [-59, 59]) {
      addBox(THREE, scene, 'Marble exhibition pilaster', materials.marble, [1.6, 31, 1.8], [x, 15, z]);
      addBox(THREE, scene, 'Pilaster gold capital', materials.gold, [2.4, .7, 2.4], [x, 30.2, z]);
      addBox(THREE, scene, 'Pilaster gold base', materials.gold, [2.0, .75, 2.1], [x, .42, z]);
    }
    addBox(THREE, scene, 'Coffered ceiling transverse beam', materials.marble, [128, .6, .9], [0, 31, z]);
  }
  for (const x of [-45, -22.5, 0, 22.5, 45]) addBox(THREE, scene, 'Coffered ceiling longitudinal inlay', materials.gold, [.16, .14, 214], [x, 30.9, -2]);
  // Grand entrance portico: paired fluted supports, gilt arch, and luminous canopy.
  for (const x of [-16, 16]) {
    const column = new THREE.Mesh(new THREE.CylinderGeometry(.86, 1.1, 19, 20), materials.marble); column.name = 'Grand entrance marble column'; column.position.set(x, 9.5, 99.9); column.castShadow = true; scene.add(column);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, .9, 24), materials.gold); base.position.set(x, .5, 99.9); scene.add(base);
    const capital = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1, 1.1, 24), materials.gold); capital.position.set(x, 19.1, 99.9); scene.add(capital);
  }
  addBox(THREE, scene, 'Grand entrance gold canopy', materials.gold, [36, .65, 4], [0, 21.5, 101.5]);
  const entryTitle = worldLabel(THREE, 'THINGS I AM OBSESSED WITH', 'A LITTLE BIRTHDAY GIFT MADE FOR YOU'); entryTitle.name = 'Birthday dedication inscription'; entryTitle.scale.set(1.05, 1.05, 1); entryTitle.position.set(0, 26.5, 97.2); scene.add(entryTitle);
  // Slim ceiling coves give the long hall a quiet, warm architectural glow.
  for (const x of [-57, 57]) {
    const cove = new THREE.PointLight('#f2d8ad', 96, 34, 1.7); cove.position.set(x, 23, -2); scene.add(cove);
    addBox(THREE, scene, 'Warm ceiling cove', materials.light, [.22, .12, 210], [x, 30.8, -2]);
  }

  const photoDisplays = [], obstacles = [];
  const sectionDefinitions = [
    { title: 'WELCOME TO YOUR WORLD', subtitle: 'A LITTLE SOMETHING MADE FOR YOU', stands: [[-27, 67, 0], [0, 67, 0], [27, 67, 0]] },
    { title: 'LITTLE MOMENTS, BIG FEELINGS', subtitle: 'MEMORIES I HOLD CLOSE', stands: [[-22, 31, 0], [-7.5, 31, 0], [7.5, 31, 0], [22, 31, 0], [-22, 3, 0], [-7.5, 3, 0], [7.5, 3, 0], [22, 3, 0]] },
    { title: 'MEMORIES TO KEEP CLOSE', subtitle: 'A QUIETER CORNER, JUST FOR YOU', stands: [-48, -21, 6, 33].map(z => [-45, z, Math.PI / 2]) },
    { title: 'YOUR BRIGHTEST MOMENTS', subtitle: 'LITTLE THINGS THAT MAKE ME SMILE', stands: [-48, -21, 6, 33].map(z => [45, z, -Math.PI / 2]) },
    { title: 'MADE ESPECIALLY FOR YOU', subtitle: 'A FEW MOMENTS HELD CLOSE', stands: [[-26, -70, 0], [0, -70, 0], [26, -70, 0]], highlight: true },
    { title: 'A FEW WORDS FROM MY HEART', subtitle: 'UNTIL OUR NEXT MEMORY', stands: [[-43, -94, 0], [-21.5, -94, 0], [0, -94, 0], [21.5, -94, 0], [43, -94, 0]] }
  ];
  sectionDefinitions.forEach((section, sectionIndex) => {
    const centerZ = section.stands.reduce((sum, stand) => sum + stand[1], 0) / section.stands.length;
    const signX = sectionIndex === 2 ? -37 : sectionIndex === 3 ? 37 : 0;
    addSectionSign(THREE, scene, materials, section.title, section.subtitle, signX, Math.min(74, centerZ + (sectionIndex === 0 ? 9 : 12)), sectionIndex === 5 ? 31 : 25);
    section.stands.forEach(([x, z], standIndex) => {
      const id = `G${sectionIndex + 1}-${String(standIndex + 1).padStart(2, '0')}`;
      const rotation = sectionIndex === 2 ? Math.PI / 2 : sectionIndex === 3 ? -Math.PI / 2 : 0;
      const record = createPhotoStand(THREE, scene, materials, id, x, z, rotation, Boolean(section.highlight));
      record.section = section.title; photoDisplays.push(record); obstacles.push({ x, z, radius: 3.1 });
    });
  });

  function collides(x, z, radius = .38) {
    if (Math.abs(x) > 61 - radius || z > 120 - radius || z < -108 + radius) return true;
    return obstacles.some(obstacle => Math.hypot(x - obstacle.x, z - obstacle.z) < obstacle.radius + radius);
  }
  function setPhoto(id, image) {
    const display = photoDisplays.find(entry => entry.id === id); if (!display) return false;
    display.setImage(image); return true;
  }
  // PDF photos are followed by the four recently added photographs, filling
  // all 27 prepared stands in exhibition order.
  photoDisplays.forEach((display, index) => {
    if (index < 27) {
      display.photoSource = `/images/obsessions/obsession-photo-${String(index + 1).padStart(2, '0')}.jpg`;
      if (typeof document !== 'undefined') display.setImage(display.photoSource);
    }
  });
  function setReducedEffects(enabled) { void enabled; }
  return { scene, collides, photoDisplays, sections: sectionDefinitions.map(({ title }) => title), setPhoto, setReducedEffects, activatePortal: () => {} };
}
