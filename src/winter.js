import { createAura } from './aura.js';

function createWinterPhotoArtwork(THREE, caption, imageUrl) {
  if (imageUrl && typeof document !== 'undefined') {
    const texture = new THREE.TextureLoader().load(imageUrl);
    texture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false });
  }
  if (typeof document === 'undefined') return new THREE.MeshStandardMaterial({ color: '#243d65', roughness: .72 });
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 960;
  const context = canvas.getContext('2d');
  const sky = context.createLinearGradient(0, 0, 0, 960); sky.addColorStop(0, '#17284d'); sky.addColorStop(.56, '#607fa9'); sky.addColorStop(1, '#d6e8f0');
  context.fillStyle = sky; context.fillRect(0, 0, 768, 960);
  const aurora = context.createLinearGradient(0, 150, 650, 520); aurora.addColorStop(0, 'rgba(74,238,195,0)'); aurora.addColorStop(.45, 'rgba(112,240,216,.65)'); aurora.addColorStop(1, 'rgba(180,166,255,0)');
  context.strokeStyle = aurora; context.lineWidth = 52; context.beginPath(); context.moveTo(-80, 360); context.bezierCurveTo(120, 80, 440, 520, 830, 170); context.stroke();
  context.fillStyle = 'rgba(255,246,220,.95)'; context.beginPath(); context.arc(545, 204, 86, 0, Math.PI * 2); context.fill();
  for (const [points, color] of [[[[0,650],[130,420],[285,650]],'#435879'],[[[165,680],[405,385],[650,680]],'#344a6b'],[[[470,660],[650,470],[800,660]],'#526c8e']]) {
    context.fillStyle = color; context.beginPath(); context.moveTo(...points[0]); for (const point of points.slice(1)) context.lineTo(...point); context.closePath(); context.fill();
    context.fillStyle = 'rgba(241,249,255,.88)'; context.beginPath(); context.moveTo(...points[1]); context.lineTo(points[1][0]-38, points[1][1]+56); context.lineTo(points[1][0]+32, points[1][1]+42); context.closePath(); context.fill();
  }
  context.fillStyle = '#f7fbff';
  for (let i = 0; i < 95; i++) { const x = (i * 197 + 43) % 768, y = (i * 313 + 17) % 570, r = i % 11 === 0 ? 3 : 1.4; context.globalAlpha = .42 + (i % 5) * .1; context.beginPath(); context.arc(x, y, r, 0, Math.PI * 2); context.fill(); }
  context.globalAlpha = 1; context.fillStyle = 'rgba(10,20,43,.68)'; context.fillRect(0, 785, 768, 175);
  context.textAlign = 'center'; context.shadowColor = 'rgba(157,215,255,.7)'; context.shadowBlur = 22; context.fillStyle = '#fff8e7';
  context.font = '600 42px Georgia, serif'; context.fillText(caption, 384, 854); context.font = '30px Georgia, serif'; context.fillText('11:11 · WINTER MEMORIES', 384, 908);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: texture, roughness: .76 });
}

export function buildWinterBallroom(THREE) {
  const scene = new THREE.Scene();
  scene.name = 'Enchanted Winter Ballroom';
  scene.background = new THREE.Color('#101d3c');
  scene.fog = new THREE.FogExp2('#20395b', 0.0038);

  const mats = {
    ice: new THREE.MeshPhysicalMaterial({ color: '#bfe8ff', roughness: .13, metalness: .22, clearcoat: .9, clearcoatRoughness: .08 }),
    crystal: new THREE.MeshPhysicalMaterial({ color: '#d9f5ff', roughness: .08, metalness: .34, clearcoat: 1, clearcoatRoughness: .04 }),
    silver: new THREE.MeshStandardMaterial({ color: '#d9e7f2', roughness: .22, metalness: .78 }),
    wall: new THREE.MeshStandardMaterial({ color: '#203453', roughness: .56, metalness: .16 }),
    snow: new THREE.MeshStandardMaterial({ color: '#e7f4ff', roughness: .73 }),
    pine: new THREE.MeshStandardMaterial({ color: '#153b40', roughness: .82 }),
    gold: new THREE.MeshStandardMaterial({ color: '#c9ae72', roughness: .22, metalness: .8 }),
  };
  const box = (parent, name, mat, x, y, z, w, h, d) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.name = name; mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const cylinder = (parent, name, mat, x, y, z, top, bottom, h, sides = 12) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, h, sides), mat);
    mesh.name = name; mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };

  scene.add(new THREE.HemisphereLight('#cfe9ff', '#253351', 1.8));
  const moon = new THREE.DirectionalLight('#d5e9ff', 2.25); moon.position.set(-18, 28, 15); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); scene.add(moon);
  const heartLight = new THREE.PointLight('#8bdcff', 165, 48, 1.65); heartLight.position.set(0, 14, 0); scene.add(heartLight);
  const auroraLight = new THREE.PointLight('#66e8c9', 85, 46, 1.8); auroraLight.position.set(0, 18, -23); scene.add(auroraLight);

  // A spacious 60 metre crystal hall with polished snowglass flooring.
  box(scene, 'winter ballroom snowglass floor', new THREE.MeshPhysicalMaterial({ color: '#c5e4f4', roughness: .18, metalness: .27, clearcoat: 1, clearcoatRoughness: .07 }), 0, -.28, 0, 62, .55, 62);
  box(scene, 'north wall lower band', mats.wall, 0, 1.55, -30.7, 62, 3.1, 1.2);
  box(scene, 'north wall upper band', mats.wall, 0, 18.5, -30.7, 62, 3, 1.2);
  for(const [x,width] of [[-29.7,2.6],[-10,3.2],[10,3.2],[29.7,2.6]])box(scene,'north window stone pier',mats.wall,x,10,-30.7,width,13.8,1.2);
  box(scene, 'south wall', mats.wall, 0, 10, 30.7, 62, 20, 1.2);
  box(scene, 'ceiling', new THREE.MeshStandardMaterial({ color: '#172846', roughness: .5, metalness: .22 }), 0, 20.1, 0, 62, .8, 62);
  for (const side of [-1, 1]) box(scene, 'ice side wall', mats.wall, side * 30.7, 10, 0, 1.2, 20, 62);

  // Three tall windows look through to mountains, stars and a living aurora.
  for (const x of [-20, 0, 20]) {
    box(scene, 'window glass', new THREE.MeshPhysicalMaterial({ color: '#8ebbd7', transparent: true, opacity: .13, roughness: .12, metalness: .16, side: THREE.DoubleSide, depthWrite: false }), x, 10.1, -30.05, 16.8, 13.5, .09);
    for (const dx of [-8.5, 8.5]) box(scene, 'silver window mullion', mats.silver, x + dx, 10.1, -29.88, .24, 14.1, .28);
    for (const y of [3.2, 17]) box(scene, 'silver window rail', mats.silver, x, y, -29.88, 17.2, .24, .28);
    box(scene, 'window centre mullion', mats.silver, x, 10.1, -29.86, .13, 13.5, .22);
  }
  for (const x of [-11, 11]) box(scene, 'window dividing pier', mats.ice, x, 9.8, -30.1, 1.1, 18.5, 1.3);

  // Snowy mountain silhouettes and firs sit beyond the window plane in 3D.
  for (const [x, z, r, h] of [[-34,-39,9,15],[-23,-42,12,19],[-9,-40,9,13],[9,-41,11,18],[25,-40,13,21],[39,-39,10,15]]) {
    const mountain = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), new THREE.MeshStandardMaterial({ color: '#536b91', roughness: .94 }));
    mountain.name = 'snowy mountain beyond window'; mountain.position.set(x, h / 2 - 1, z); mountain.rotation.y = .35; mountain.castShadow = true; scene.add(mountain);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * .43, h * .47, 5), mats.snow); cap.position.set(x, h * .73 - 1, z - .05); cap.rotation.y = .35; scene.add(cap);
  }

  // Aurora curtains use a light vertex grid whose waves gently shift over time.
  const auroraGeometry = new THREE.BufferGeometry();
  const cols = 80, rows = 9, positions = new Float32Array((cols + 1) * (rows + 1) * 3), base = new Float32Array(positions.length), indices = [];
  for (let row = 0; row <= rows; row++) for (let col = 0; col <= cols; col++) {
    const i = (row * (cols + 1) + col) * 3, x = -39 + col * .975, y = 12 + row * 1.9;
    positions[i] = base[i] = x; positions[i + 1] = base[i + 1] = y; positions[i + 2] = base[i + 2] = -36.4 - row * .015;
    if (row < rows && col < cols) { const a = row * (cols + 1) + col, b = a + 1, c = a + cols + 1, d = c + 1; indices.push(a, c, b, b, c, d); }
  }
  auroraGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3)); auroraGeometry.setIndex(indices);
  const aurora = new THREE.Mesh(auroraGeometry, new THREE.MeshBasicMaterial({ color: '#65f1d1', transparent: true, opacity: .48, side: THREE.DoubleSide, depthWrite: false })); aurora.name = 'animated northern lights'; scene.add(aurora);
  const aurora2 = new THREE.Mesh(auroraGeometry.clone(), new THREE.MeshBasicMaterial({ color: '#7e9bff', transparent: true, opacity: .31, side: THREE.DoubleSide, depthWrite: false })); aurora2.position.set(0, 1.1, .12); scene.add(aurora2);
  const stars = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: '#e1f5ff', size: .16, transparent: true, opacity: .8, sizeAttenuation: true }));
  const starData = new Float32Array(320 * 3); for (let i = 0; i < 320; i++) { starData[i*3] = (Math.random()-.5)*78; starData[i*3+1] = 10+Math.random()*25; starData[i*3+2] = -45-Math.random()*4; }
  stars.geometry.setAttribute('position', new THREE.BufferAttribute(starData, 3)); scene.add(stars);

  // Faceted ice pillars, silver foot rings and crystal finials line the room.
  const solidObstacles = [];
  const obstacle = (x,z,r) => solidObstacles.push({ x,z,r });
  for (const x of [-24,24]) for (const z of [-18,-3,13]) {
    cylinder(scene, 'faceted ice pillar', mats.ice, x, 9, z, .72, .95, 18, 8);
    cylinder(scene, 'pillar silver foot', mats.silver, x, .52, z, 1.2, 1.2, .34, 12);
    cylinder(scene, 'pillar crown', mats.crystal, x, 18.5, z, 1.12, .76, .7, 8);
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(.68, 0), mats.crystal); tip.position.set(x, 19.35, z); scene.add(tip);
    obstacle(x,z,1.36);
  }

  // Crystal chandeliers sparkle over the ballroom and main dance floor.
  const chandeliers = [];
  for (const [cx,cy,cz,scale] of [[0,15,0,1],[ -17,15,-13,.68],[17,15,-13,.68],[ -17,15,15,.68],[17,15,15,.68]]) {
    const group = new THREE.Group(); group.position.set(cx,cy,cz); group.scale.setScalar(scale); scene.add(group); chandeliers.push(group);
    cylinder(group, 'chandelier silver crown', mats.silver, 0, 0, 0, .86, .62, .5, 12);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,x=Math.cos(a)*2.05,z=Math.sin(a)*2.05;
      const arm=cylinder(group,'swept chandelier arm',mats.silver,x,-.25,z,.065,.065,4.1,8);arm.rotation.z=Math.PI/2-a;
      const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.28,0),mats.crystal);crystal.position.set(x,-.78,z);group.add(crystal);
      const lamp=new THREE.Mesh(new THREE.SphereGeometry(.13,10,8),new THREE.MeshBasicMaterial({color:'#e1faff'}));lamp.position.set(x,-.47,z);group.add(lamp);
    }
    cylinder(group,'chandelier drop',mats.crystal,0,-1.25,0,.2,.42,2.1,8);
  }

  // Snow-laden trees and tiny emissive ornaments decorate the perimeter.
  const treePositions=[[-26,-23],[-20,-25],[20,-25],[26,-22],[-27,-5],[27,-5],[-27,21],[27,21],[-17,24],[17,24]];
  for(const [x,z] of treePositions){
    cylinder(scene,'tree trunk',new THREE.MeshStandardMaterial({color:'#473a32',roughness:.9}),x,.95,z,.25,.32,1.9,8);
    for(let tier=0;tier<3;tier++){
      const h=3.6-tier*.45,r=1.65-tier*.25,y=1.8+tier*1.9;
      const pine=new THREE.Mesh(new THREE.ConeGeometry(r,h,9),mats.pine);pine.position.set(x,y,z);pine.castShadow=true;scene.add(pine);
      const snowcap=new THREE.Mesh(new THREE.ConeGeometry(r*.72,h*.68,9),mats.snow);snowcap.position.set(x,y+.25,z-.02);scene.add(snowcap);
    }
    for(let i=0;i<9;i++){
      const a=i*2.4,y=1.7+(i%3)*1.65,rad=1.22-(i%3)*.16;
      const light=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),new THREE.MeshBasicMaterial({color:i%3===0?'#a4f2ff':i%3===1?'#f1e1ab':'#c4b5ff'}));
      light.position.set(x+Math.cos(a)*rad,y,z+Math.sin(a)*rad);scene.add(light);
    }
    obstacle(x,z,1.55);
  }

  // Four freestanding portrait displays frame the dance floor from its corners.
  const photoStands=[];
  const photoStandPlacements=[
    [1,-14,-12,Math.PI/2,'/images/winter-photo-1.jpeg'],
    [2,14,-12,-Math.PI/2,'/images/winter-photo-2.jpeg'],
    [3,-14,12,Math.atan2(14,-12),'/images/winter-photo-3.jpeg'],
    [4,14,12,Math.atan2(-14,-12),'/images/winter-photo-4.jpeg']
  ];
  for(const [index,x,z,yaw,imageUrl] of photoStandPlacements){
    const stand=new THREE.Group(); stand.name=`winter photo stand ${index}`; stand.position.set(x,0,z); stand.rotation.y=yaw; scene.add(stand);
    box(stand,'photo stand weighted silver base',mats.silver,0,.22,0,3.5,.34,1.8);
    box(stand,'photo stand centre post',mats.silver,0,1.15,-.18,.22,1.9,.24);
    box(stand,'photo stand rear easel brace',mats.silver,0,1.68,-.72,.18,2.35,.18).rotation.x=-.3;
    box(stand,'photo stand frame backing',mats.wall,0,3.05,-.08,3.05,4.7,.38);
    box(stand,'photo stand frame top',mats.gold,0,5.43,.16,2.9,.2,.28);
    box(stand,'photo stand frame bottom',mats.gold,0,.67,.16,2.9,.2,.28);
    box(stand,'photo stand frame left',mats.gold,-1.35,3.05,.16,.2,4.9,.28);
    box(stand,'photo stand frame right',mats.gold,1.35,3.05,.16,.2,4.9,.28);
    const artwork=new THREE.Mesh(new THREE.PlaneGeometry(2.42,4.3),createWinterPhotoArtwork(THREE,'',imageUrl));
    artwork.name=`winter photo artwork ${index}`; artwork.position.set(0,3.06,.18); stand.add(artwork);
    const finial=new THREE.Mesh(new THREE.OctahedronGeometry(.42,1),mats.crystal); finial.name='photo stand crystal finial'; finial.position.set(0,5.65,.16); stand.add(finial);
    for(const side of [-1,1]){const foot=new THREE.Mesh(new THREE.SphereGeometry(.14,10,8),new THREE.MeshBasicMaterial({color:'#b9f1ff'}));foot.position.set(side*1.42,.43,.28);stand.add(foot);}
    photoStands.push(stand); obstacle(x,z,index<3?1.8:2.3);
  }

  // A silver return arch gives the player an in-world route back to the museum.
  for(const x of [-2.5,2.5]){
    cylinder(scene,'museum return arch pier',mats.ice,x,4,27, .38,.55,8,8);
    const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.55,1),mats.crystal);gem.position.set(x,8.5,27);scene.add(gem);
  }
  const archTop=box(scene,'museum return arch lintel',mats.silver,0,8.35,27,5.6,.4,.55);
  const portalGlow=new THREE.Mesh(new THREE.PlaneGeometry(4.5,7.5),new THREE.MeshBasicMaterial({color:'#a3e9ff',transparent:true,opacity:.16,side:THREE.DoubleSide,depthWrite:false}));portalGlow.name='glowing museum return portal';portalGlow.position.set(0,4.2,27);scene.add(portalGlow);
  const portalRing=new THREE.Mesh(new THREE.TorusGeometry(2.35,.09,10,48),mats.crystal);portalRing.name='museum return portal ring';portalRing.position.set(0,4.1,26.75);scene.add(portalRing);
  const portalAura=createAura(THREE,scene,{name:'winter museum portal',color:'#72d7ff',accent:'#c6f4ff',radius:2.35,intensity:26,distance:21,particles:54,beam:true,beamLength:12,beamDirection:-1});portalAura.root.position.set(0,4.1,27);

  // GPU-rendered snow: one Points draw call, with a small CPU position update.
  const snowCount=1700, snowPositions=new Float32Array(snowCount*3), snowVelocity=new Float32Array(snowCount*3);let activeSnowCount=snowCount;
  for(let i=0;i<snowCount;i++){
    snowPositions[i*3]=(Math.random()-.5)*58;snowPositions[i*3+1]=Math.random()*20;snowPositions[i*3+2]=(Math.random()-.5)*58;
    snowVelocity[i*3]=(.18+Math.random()*.35)*(Math.random()<.5?-1:1);snowVelocity[i*3+1]=.7+Math.random()*.9;snowVelocity[i*3+2]=(.1+Math.random()*.25)*(Math.random()<.5?-1:1);
  }
  const snowGeometry=new THREE.BufferGeometry();snowGeometry.setAttribute('position',new THREE.BufferAttribute(snowPositions,3));
  const snow=new THREE.Points(snowGeometry,new THREE.PointsMaterial({color:'#f2fbff',size:.085,transparent:true,opacity:.83,depthWrite:false,sizeAttenuation:true}));snow.name='continuous ballroom snowfall';scene.add(snow);

  function setReducedEffects(enabled){activeSnowCount=enabled?Math.floor(snowCount*.4):snowCount;snowGeometry.setDrawRange(0,activeSnowCount);portalAura.setReducedEffects(enabled);}
  function update(dt,time){
    const attr=snow.geometry.attributes.position;
    for(let i=0;i<activeSnowCount;i++){
      const j=i*3;snowPositions[j]+=snowVelocity[j]*dt+Math.sin(time*.42+i*.17)*.0018;
      snowPositions[j+1]-=snowVelocity[j+1]*dt;snowPositions[j+2]+=snowVelocity[j+2]*dt+Math.cos(time*.33+i*.11)*.001;
      if(snowPositions[j+1]<.08){snowPositions[j+1]=19.6;snowPositions[j]=(Math.random()-.5)*58;snowPositions[j+2]=(Math.random()-.5)*58;}
      if(Math.abs(snowPositions[j])>29)snowPositions[j]*=-.92;
    }
    attr.needsUpdate=true;
    for(let i=0;i<positions.length/3;i++){
      const j=i*3,x=base[j],row=(base[j+1]-12)/1.9;
      positions[j+1]=base[j+1]+Math.sin(x*.16+time*.34+row*.48)*(.45+row*.07)+Math.sin(x*.075-time*.22)*.55;
    }
    auroraGeometry.attributes.position.needsUpdate=true;
    aurora2.geometry.attributes.position.array.set(positions);aurora2.geometry.attributes.position.needsUpdate=true;
    heartLight.intensity=155+Math.sin(time*.9)*12;portalGlow.material.opacity=.13+Math.sin(time*1.4)*.045;portalRing.rotation.z=time*.16;
    portalAura.update(dt,time);
    for(const [i,chandelier] of chandeliers.entries())chandelier.rotation.y=Math.sin(time*.32+i)*.012;
  }

  function collides(x,z,radius=.38){
    if(Math.abs(x)>29.5-radius||Math.abs(z)>29.5-radius)return true;
    return solidObstacles.some(o=>Math.abs(x-o.x)<o.r+radius&&Math.abs(z-o.z)<o.r+radius);
  }
  setReducedEffects(typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  return { scene, update, collides, obstacles:solidObstacles, photoStandCount:photoStands.length, setReducedEffects, activatePortal:portalAura.activate };
}

export function createWinterOrb(THREE,parent,position={x:5,y:3.2,z:12}){
  const group=new THREE.Group();group.name='Winter ballroom destination orb';group.position.set(position.x,position.y,position.z);parent.add(group);
  const haloMat=new THREE.MeshBasicMaterial({color:'#79d8ff',transparent:true,opacity:.24,side:THREE.DoubleSide});
  const halo=new THREE.Mesh(new THREE.TorusGeometry(1.05,.045,10,48),haloMat);halo.rotation.x=Math.PI/2;group.add(halo);
  const orbMaterial=new THREE.MeshPhysicalMaterial({color:'#b5edff',emissive:'#2487bc',emissiveIntensity:.9,roughness:.1,metalness:.24,clearcoat:1,clearcoatRoughness:.04});
  const orb=new THREE.Mesh(new THREE.SphereGeometry(.72,32,24),orbMaterial);orb.name='Let’s Do One More Trend';orb.castShadow=true;group.add(orb);
  const rune=new THREE.Mesh(new THREE.IcosahedronGeometry(.9,1),new THREE.MeshBasicMaterial({color:'#d8f7ff',wireframe:true,transparent:true,opacity:.42}));group.add(rune);
  const count=92,positions=new Float32Array(count*3),phase=new Float32Array(count);
  for(let i=0;i<count;i++){phase[i]=Math.random()*Math.PI*2;positions[i*3]=(Math.random()-.5)*2.2;positions[i*3+1]=(Math.random()-.5)*2.5;positions[i*3+2]=(Math.random()-.5)*1.7;}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  const flakes=new THREE.Points(geometry,new THREE.PointsMaterial({color:'#dbf7ff',size:.045,transparent:true,opacity:.8,depthWrite:false}));group.add(flakes);
  const aura=createAura(THREE,group,{name:'winter dance orb',color:'#73dcff',accent:'#e3f8ff',radius:.72,intensity:18,distance:10,particles:44});let activeCount=count;
  function setReducedEffects(enabled){activeCount=enabled?Math.floor(count*.45):count;geometry.setDrawRange(0,activeCount);aura.setReducedEffects(enabled);}
  return {group,orb,activate:aura.activate,setReducedEffects,update(dt,time,hovered=false){const pulse=1+Math.sin(time*1.7)*.035+(hovered ? .075 : 0);orb.scale.setScalar(pulse);rune.rotation.set(time*.12,time*.31,-time*.09);halo.rotation.z=time*.18;halo.material.opacity=hovered ? .48 : .24;aura.update(dt,time);orbMaterial.emissiveIntensity=.9+(hovered ? .35 : 0)+aura.activation*1.25;const p=geometry.attributes.position;for(let i=0;i<activeCount;i++){const a=phase[i]+time*.65+aura.activation*.8,r=.68+.15*Math.sin(time+i);p.array[i*3]=Math.cos(a)*r*(1-aura.activation*.25);p.array[i*3+1]=Math.sin(a)*1.15;p.array[i*3+2]=Math.sin(a*.7)*.78;}p.needsUpdate=true;}};
}

// Reparent the existing character groups without cloning or rebuilding their
// models, materials, or animation state.
export function moveCharactersBetweenScenes(fromScene,toScene,characters,poses){
  for(const character of characters)fromScene.remove(character.root);
  characters.forEach((character,index)=>{
    toScene.add(character.root);
    const pose=poses?.[index];
    if(pose){character.root.position.set(pose.x,pose.y,pose.z);character.root.rotation.y=pose.yaw;}
  });
}
